export interface FoodPostComment {
  id: string;
  author: string;
  text: string;
  time: string;
}

export interface FoodPost {
  id: string;
  sellerName: string;
  shopName: string;
  trustLevel: "TRUSTED" | "NEW";
  verifiedCount: number;
  title: string;
  description: string;
  dropOffZone: string;
  cutoffTime: string;
  imageUrl?: string;
  accentGradient: string;
  menuItems: Array<{ name: string; price: number }>;
  comments: FoodPostComment[];
  createdAt: string;
}

export const INITIAL_COMMUNITY_POSTS: FoodPost[] = [
  {
    id: "post-comtam-trua",
    sellerName: "Chị Lan Bếp Cư Dân",
    shopName: "Cơm Tấm Sườn Nướng Cô Lan",
    trustLevel: "TRUSTED",
    verifiedCount: 126,
    title: "Mở gom Cơm Tấm Sườn Nướng nóng hổi trưa nay — Free ship Sảnh S2 & Rào cổng Khu B!",
    description:
      "Sườn ướp mật ong nướng than hoa, nước mắm kẹo nhà làm. Cư dân bình luận món + điểm nhận bên dưới, Tin Ting tự tạo mã đơn & VietQR khớp tiền nha!",
    dropOffZone: "Sảnh S2 • Rào cổng sau Khu B",
    cutoffTime: "Chốt 11:15",
    imageUrl: "/images/food-comtam.svg",
    accentGradient: "from-[#A50064] via-[#D81174] to-[#F59E0B]",
    menuItems: [
      { name: "Sườn bì", price: 40000 },
      { name: "Sườn bì chả", price: 45000 },
      { name: "Trứng ốp la", price: 10000 },
      { name: "Canh chua", price: 15000 },
    ],
    comments: [
      {
        id: "c1",
        author: "Mèo Ú",
        text: "Sảnh S2 tầng 12 p.1204 cho 1 sườn bì chả + 1 trứng ốp la, không hành nha cô, sdt 0912345678",
        time: "5 phút trước",
      },
      {
        id: "c2",
        author: "Minh Khôi",
        text: "Rào cổng sau Khu B phòng 405 lấy 2 sườn bì ít cơm nhé 0987654321",
        time: "2 phút trước",
      },
      {
        id: "c3",
        author: "Tuấn Anh",
        text: "Sảnh S2 1 phần đặc biệt như cũ nha chị (không rõ có trứng ko)",
        time: "Vừa xong",
      },
    ],
    createdAt: "10:45 hôm nay",
  },
  {
    id: "post-bundau-ktx",
    sellerName: "Bếp Sinh Viên ĐHQG",
    shopName: "Bún Đậu Mắm Tôm & Trà Đào KTX",
    trustLevel: "TRUSTED",
    verifiedCount: 84,
    title: "Gom chiều KTX Khu A & Tòa BA4: Bún đậu mẹt tá lả + Nem chua rán giòn rụm",
    description:
      "Đậu chiên nóng ngay trước khi giao ra Hàng rào Khu A và Tòa BA4. Có mắm tôm hoặc nước mắm tỏi ớt riêng.",
    dropOffZone: "Hàng rào Khu A • Tòa BA4",
    cutoffTime: "Chốt 17:30",
    imageUrl: "/images/food-bundau.svg",
    accentGradient: "from-[#3B82F6] via-[#7C3AED] to-[#E1147B]",
    menuItems: [
      { name: "Bún đậu đầy đủ", price: 45000 },
      { name: "Nem chua rán", price: 15000 },
      { name: "Trà đào", price: 20000 },
      { name: "Trà sữa trân châu", price: 30000 },
    ],
    comments: [
      {
        id: "c4",
        author: "Hà Linh",
        text: "Hàng rào Khu A lầu 4 p.408 cho em 1 bún đậu đầy đủ + 1 trà đào nhé",
        time: "8 phút trước",
      },
      {
        id: "c5",
        author: "Anh Đức",
        text: "Tòa BA4 phòng 302 lấy 2 bún đậu đầy đủ + 1 nem chua rán giao gấp",
        time: "1 phút trước",
      },
    ],
    createdAt: "14:10 hôm nay",
  },
];

