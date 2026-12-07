const Pet = require('../models/petModel');
const User = require('../models/userModel');

/*
 * Lưu tin để xem lại nhanh.
 *
 * Gắn với TÀI KHOẢN chứ không với trình duyệt: lưu trên web thì mở app vẫn
 * thấy, và đổi máy không mất.
 *
 * Gọi là "lưu" chứ không phải "thích": thả tim vào tin "chó lạc ở Quận 7"
 * đọc lên như thích chuyện người ta mất chó. Không có bộ đếm công khai nào —
 * ai lưu tin nào là việc riêng của người đó.
 */

// Trần số tin mỗi người lưu. Không có trần thì một tài khoản lưu được mọi tin
// trong database, mỗi lần mở danh sách là kéo cả database về.
const MAX_SAVED = 200;

exports.MAX_SAVED = MAX_SAVED;

exports.list_saved = async (req, res) => {
  try {
    const user = await User.findById(req.user.sub).select('+savedPets').lean();
    if (!user) return res.status(404).json({ message: 'Không tìm thấy tài khoản' });

    const ids = user.savedPets || [];
    if (ids.length === 0) return res.json({ pets: [], total: 0 });

    // Pet.find mặc định đã bỏ các trường select: false (mã băm xác nhận, đặc
    // điểm bí mật, vector nhúng) — đúng như danh sách công khai.
    const pets = await Pet.find({ _id: { $in: ids } }).lean();
    const theoMa = new Map(pets.map((p) => [String(p._id), p]));

    // Mới lưu đứng đầu. $in không giữ thứ tự nên phải tự xếp theo mảng gốc.
    const daXep = ids.slice().reverse().map((id) => theoMa.get(String(id))).filter(Boolean);

    /*
     * Dọn mã của tin đã bị xoá — chủ tin tự xoá, quản trị viên xoá, hoặc tác
     * vụ dọn tin đoàn tụ quá hạn. Dọn lúc đọc thay vì lúc xoá: lúc xoá thì
     * phải quét mọi tài khoản, còn ở đây chỉ đụng đúng một tài khoản.
     *
     * Không dọn thì những mã chết đó vẫn chiếm chỗ trong trần MAX_SAVED, và
     * người dùng bị báo "đã lưu đủ" trong khi danh sách họ thấy còn trống.
     */
    const maChet = ids.filter((id) => !theoMa.has(String(id)));
    if (maChet.length > 0) {
      await User.updateOne({ _id: user._id }, { $pull: { savedPets: { $in: maChet } } });
    }

    res.json({ pets: daXep, total: daXep.length });
  } catch (err) {
    console.error('list_saved:', err && err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.save_pet = async (req, res) => {
  try {
    const petId = req.params.petId;
    if (!(await Pet.exists({ _id: petId }))) {
      return res.status(404).json({ message: 'Pet not found' });
    }

    /*
     * Một lệnh, có điều kiện: chỉ thêm khi CHƯA có trong mảng VÀ mảng còn chỗ
     * (phần tử thứ MAX_SAVED chưa tồn tại). Đọc lên kiểm rồi mới ghi thì hai
     * lượt bấm cùng lúc đều thấy "chưa có" và mã bị thêm hai lần.
     */
    const ketQua = await User.updateOne(
      {
        _id: req.user.sub,
        savedPets: { $ne: petId },
        [`savedPets.${MAX_SAVED - 1}`]: { $exists: false },
      },
      { $push: { savedPets: petId } },
    );

    if (ketQua.modifiedCount === 0) {
      // Không thêm được: hoặc đã lưu từ trước (vẫn là thành công — bấm lưu
      // hai lần không phải lỗi), hoặc đã đầy.
      const user = await User.findById(req.user.sub).select('+savedPets').lean();
      if (!user) return res.status(404).json({ message: 'Không tìm thấy tài khoản' });
      const daCo = (user.savedPets || []).some((id) => String(id) === String(petId));
      if (!daCo) {
        return res.status(409).json({
          message: `Bạn đã lưu tối đa ${MAX_SAVED} tin. Bỏ lưu bớt rồi thử lại.`,
        });
      }
    }

    res.json({ saved: true });
  } catch (err) {
    console.error('save_pet:', err && err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// Bỏ lưu. Không kiểm tin còn tồn tại: tin đã bị xoá thì càng phải bỏ được.
// Bỏ một tin chưa từng lưu cũng trả về thành công — kết quả cuối vẫn đúng.
exports.unsave_pet = async (req, res) => {
  try {
    await User.updateOne({ _id: req.user.sub }, { $pull: { savedPets: req.params.petId } });
    res.json({ saved: false });
  } catch (err) {
    console.error('unsave_pet:', err && err.message);
    res.status(500).json({ message: 'Server error' });
  }
};
