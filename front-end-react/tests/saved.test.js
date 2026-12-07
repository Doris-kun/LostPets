// Store tin đã lưu: đổi giao diện NGAY khi bấm, máy chủ từ chối thì trả lại
// như cũ. Giả lập api để không gọi mạng; auth thì dùng thật.
jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    savedPets: jest.fn(),
    savePet: jest.fn(),
    unsavePet: jest.fn(),
  },
}));

const nap = () => {
  let mod;
  jest.isolateModules(() => {
    // eslint-disable-next-line global-require
    mod = {
      saved: require('../src/saved'),
      auth: require('../src/auth').default,
      api: require('../src/api').default,
    };
  });
  return mod;
};

const NGUOI = { _id: 'u1', name: 'Người Dùng', email: 'a@example.com', role: 'user' };

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

describe('tải danh sách mã đã lưu', () => {
  it('đã đăng nhập thì tải một lần, tin trong danh sách hiện là đã lưu', async () => {
    const { saved, auth, api } = nap();
    auth.login('tok-1', NGUOI);
    api.savedPets.mockResolvedValue({ data: { pets: [{ _id: 'p1' }, { _id: 'p2' }] } });

    await Promise.all([saved.taiMaDaLuu(), saved.taiMaDaLuu()]);

    expect(api.savedPets).toHaveBeenCalledTimes(1);
    expect(saved.coLuu('p1')).toBe(true);
    expect(saved.coLuu('p3')).toBe(false);
  });

  it('chưa đăng nhập thì không gọi máy chủ', async () => {
    const { saved, api } = nap();
    await saved.taiMaDaLuu();
    expect(api.savedPets).not.toHaveBeenCalled();
  });

  it('đăng xuất thì xoá dấu đã lưu, không để lộ sang người sau', async () => {
    const { saved, auth, api } = nap();
    auth.login('tok-1', NGUOI);
    api.savedPets.mockResolvedValue({ data: { pets: [{ _id: 'p1' }] } });
    await saved.taiMaDaLuu();

    auth.logout();
    await saved.taiMaDaLuu();
    expect(saved.coLuu('p1')).toBe(false);
  });

  it('tải hỏng thì lần sau thử lại được', async () => {
    const { saved, auth, api } = nap();
    auth.login('tok-1', NGUOI);
    api.savedPets.mockRejectedValueOnce(new Error('mạng'));
    await saved.taiMaDaLuu();

    api.savedPets.mockResolvedValueOnce({ data: { pets: [{ _id: 'p1' }] } });
    await saved.taiMaDaLuu();
    expect(saved.coLuu('p1')).toBe(true);
  });
});

describe('bấm lưu / bỏ lưu', () => {
  it('lưu thành công thì thành đã lưu, bấm lần nữa thì bỏ lưu', async () => {
    const { saved, auth, api } = nap();
    auth.login('tok-1', NGUOI);
    api.savePet.mockResolvedValue({ data: { saved: true } });
    api.unsavePet.mockResolvedValue({ data: { saved: false } });

    expect(await saved.doiTrangThaiLuu('p1')).toBe(true);
    expect(saved.coLuu('p1')).toBe(true);

    expect(await saved.doiTrangThaiLuu('p1')).toBe(false);
    expect(saved.coLuu('p1')).toBe(false);
  });

  it('đổi giao diện NGAY, trước khi máy chủ trả lời', async () => {
    const { saved, auth, api } = nap();
    auth.login('tok-1', NGUOI);
    let xong;
    api.savePet.mockReturnValue(new Promise((r) => { xong = r; }));

    const dang = saved.doiTrangThaiLuu('p1');
    expect(saved.coLuu('p1')).toBe(true);
    xong({ data: { saved: true } });
    await dang;
  });

  it('máy chủ từ chối thì trả lại như cũ và báo lỗi cho nơi gọi', async () => {
    const { saved, auth, api } = nap();
    auth.login('tok-1', NGUOI);
    api.savePet.mockRejectedValue({ response: { status: 409, data: { message: 'đầy' } } });

    await expect(saved.doiTrangThaiLuu('p1')).rejects.toBeTruthy();
    expect(saved.coLuu('p1')).toBe(false);
  });

  it('bỏ lưu hỏng thì tin vẫn là đã lưu', async () => {
    const { saved, auth, api } = nap();
    auth.login('tok-1', NGUOI);
    saved.datMaDaLuu(['p1']);
    api.unsavePet.mockRejectedValue(new Error('mạng'));

    await expect(saved.doiTrangThaiLuu('p1')).rejects.toBeTruthy();
    expect(saved.coLuu('p1')).toBe(true);
  });
});
