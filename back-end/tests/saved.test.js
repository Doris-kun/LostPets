const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-secret-chi-dung-trong-test';
const app = require('../app');
const Pet = require('../api/models/petModel');
const User = require('../api/models/userModel');
const rateLimit = require('../api/middleware/rateLimit');
const { MAX_SAVED } = require('../api/controllers/savedController');

let mongoServer;

beforeEach(() => rateLimit.reset());

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) await collections[key].deleteMany({});
});

async function signUp(email) {
  const { body } = await request(app)
    .post('/auth/register')
    .send({ name: 'Người dùng', email, password: 'matkhau123' });
  return body.token;
}

async function postPet(breed = 'Corgi') {
  const { body } = await request(app)
    .post('/pets')
    .field('type', 'lost')
    .field('species', 'Chó')
    .field('breed', breed)
    .field('color', 'Nâu trắng')
    .field('area', 'Quận 1')
    .field('contact', '0900 000 001')
    .field('secretDetail', 'vết sẹo nhỏ ở tai trái');
  return body;
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const save = (token, id) => request(app).put(`/pets/${id}/save`).set(auth(token));
const unsave = (token, id) => request(app).delete(`/pets/${id}/save`).set(auth(token));
const listSaved = (token) => request(app).get('/pets/saved').set(auth(token));

describe('lưu tin và xem lại', () => {
  it('lưu rồi thấy trong danh sách, tin mới lưu đứng đầu', async () => {
    const token = await signUp('a@example.com');
    const p1 = await postPet('Corgi');
    const p2 = await postPet('Poodle');

    expect((await save(token, p1._id)).body).toEqual({ saved: true });
    expect((await save(token, p2._id)).status).toBe(200);

    const res = await listSaved(token);
    expect(res.status).toBe(200);
    expect(res.body.pets.map((p) => p.breed)).toEqual(['Poodle', 'Corgi']);
    expect(res.body.total).toBe(2);
  });

  it('bỏ lưu thì biến khỏi danh sách', async () => {
    const token = await signUp('a@example.com');
    const pet = await postPet();
    await save(token, pet._id);

    expect((await unsave(token, pet._id)).body).toEqual({ saved: false });
    expect((await listSaved(token)).body.pets).toHaveLength(0);
  });

  it('bấm lưu hai lần không thành hai bản, bỏ lưu tin chưa lưu cũng không lỗi', async () => {
    const token = await signUp('a@example.com');
    const pet = await postPet();

    expect((await save(token, pet._id)).status).toBe(200);
    expect((await save(token, pet._id)).status).toBe(200);
    expect((await listSaved(token)).body.pets).toHaveLength(1);

    const khac = await postPet('Poodle');
    expect((await unsave(token, khac._id)).status).toBe(200);
  });

  it('bấm lưu dồn dập cùng lúc vẫn chỉ một bản', async () => {
    const token = await signUp('a@example.com');
    const pet = await postPet();

    await Promise.all(Array.from({ length: 10 }, () => save(token, pet._id)));
    const u = await User.findOne({ email: 'a@example.com' }).select('+savedPets').lean();
    expect(u.savedPets).toHaveLength(1);
  });

  it('danh sách hiện trạng thái MỚI NHẤT của tin, kể cả đã đoàn tụ', async () => {
    const token = await signUp('a@example.com');
    const pet = await postPet();
    await save(token, pet._id);
    await Pet.updateOne({ _id: pet._id }, { resolved: true });

    expect((await listSaved(token)).body.pets[0].resolved).toBe(true);
  });

  it('tin bị xoá thì tự biến khỏi danh sách và được dọn khỏi tài khoản', async () => {
    const token = await signUp('a@example.com');
    const con = await postPet('Corgi');
    const xoa = await postPet('Poodle');
    await save(token, con._id);
    await save(token, xoa._id);
    await Pet.deleteOne({ _id: xoa._id });

    const res = await listSaved(token);
    expect(res.body.pets.map((p) => p.breed)).toEqual(['Corgi']);

    const u = await User.findOne({ email: 'a@example.com' }).select('+savedPets').lean();
    expect(u.savedPets.map(String)).toEqual([String(con._id)]);
  });

  it('mỗi người một danh sách riêng', async () => {
    const a = await signUp('a@example.com');
    const b = await signUp('b@example.com');
    const pet = await postPet();
    await save(a, pet._id);

    expect((await listSaved(b)).body.pets).toHaveLength(0);
  });
});

describe('không lộ gì qua danh sách tin đã lưu', () => {
  it('không chứa đặc điểm bí mật, mã băm xác nhận hay vector nhúng', async () => {
    const token = await signUp('a@example.com');
    const pet = await postPet();
    await save(token, pet._id);

    const tin = (await listSaved(token)).body.pets[0];
    expect(tin).not.toHaveProperty('secretDetail');
    expect(tin).not.toHaveProperty('claimHash');
    expect(tin).not.toHaveProperty('embedding');
    expect(tin).not.toHaveProperty('imageId');
  });

  it('thông tin tài khoản (/auth/me) không kéo theo danh sách đã lưu', async () => {
    const token = await signUp('a@example.com');
    const pet = await postPet();
    await save(token, pet._id);

    const me = await request(app).get('/auth/me').set(auth(token));
    expect(me.body).not.toHaveProperty('savedPets');
  });
});

describe('bắt buộc đăng nhập và kiểm tra đầu vào', () => {
  it('chưa đăng nhập thì 401 ở cả ba đường', async () => {
    const pet = await postPet();
    expect((await request(app).get('/pets/saved')).status).toBe(401);
    expect((await request(app).put(`/pets/${pet._id}/save`)).status).toBe(401);
    expect((await request(app).delete(`/pets/${pet._id}/save`)).status).toBe(401);
  });

  it('lưu tin không tồn tại thì 404, mã rác cũng 404', async () => {
    const token = await signUp('a@example.com');
    expect((await save(token, new mongoose.Types.ObjectId())).status).toBe(404);
    expect((await save(token, 'khong-phai-ma')).status).toBe(404);
  });

  it('/pets/saved không bị hiểu nhầm thành một mã tin', async () => {
    const token = await signUp('a@example.com');
    const res = await listSaved(token);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ pets: [], total: 0 });
  });

  it(`lưu tối đa ${MAX_SAVED} tin, quá thì 409 và không thêm`, async () => {
    const token = await signUp('a@example.com');
    const ids = Array.from({ length: MAX_SAVED }, () => new mongoose.Types.ObjectId());
    await User.updateOne({ email: 'a@example.com' }, { savedPets: ids });

    const pet = await postPet();
    const res = await save(token, pet._id);
    expect(res.status).toBe(409);

    const u = await User.findOne({ email: 'a@example.com' }).select('+savedPets').lean();
    expect(u.savedPets).toHaveLength(MAX_SAVED);
  });

  it('đầy vì toàn mã của tin đã xoá thì mở danh sách xong lại lưu được', async () => {
    const token = await signUp('a@example.com');
    const ids = Array.from({ length: MAX_SAVED }, () => new mongoose.Types.ObjectId());
    await User.updateOne({ email: 'a@example.com' }, { savedPets: ids });

    await listSaved(token);
    const pet = await postPet();
    expect((await save(token, pet._id)).status).toBe(200);
  });
});
