import type { SocialComment, SocialPost } from "@/features/connect/types";

/**
 * Tài khoản Facebook giả lập của một người bán cơm tấm: đăng bán trên Trang của quán và trong
 * 3 nhóm cư dân / sinh viên, xen lẫn bài không phải bán hàng. Toàn bộ tên, SĐT, số phòng là hư cấu.
 * Thời gian tính lùi từ lúc gọi để danh sách luôn trông "mới".
 */
export const MOCK_FACEBOOK_ACCOUNT = {
  name: "Lan Nguyễn",
  pageName: "Cơm Tấm Cô Lan",
};

const SOURCES = {
  page: { sourceType: "PAGE" as const, sourceName: "Cơm Tấm Cô Lan", sourceDetail: "Trang · 2,4K người theo dõi" },
  condo: { sourceType: "GROUP" as const, sourceName: "Cư dân Chung cư Ánh Dương — Chợ ăn uống", sourceDetail: "Nhóm · 12K thành viên" },
  ktx: { sourceType: "GROUP" as const, sourceName: "Sinh viên KTX Khu A & B — Ăn gì hôm nay", sourceDetail: "Nhóm · 35K thành viên" },
  tro: { sourceType: "GROUP" as const, sourceName: "Khu trọ Linh Xuân — Pass đồ & đặt cơm", sourceDetail: "Nhóm · 8,1K thành viên" },
  profile: { sourceType: "PROFILE" as const, sourceName: "Trang cá nhân", sourceDetail: "Bạn bè" },
};

type Seed = {
  id: string;
  source: keyof typeof SOURCES;
  hoursAgo: number;
  message: string;
  imageUrl?: string;
  reactions: number;
  comments: Array<[author: string, text: string, minutesAfterPost: number]>;
};

const SEEDS: Seed[] = [
  {
    id: "fb-condo-comtam-trua",
    source: "condo",
    hoursAgo: 1.5,
    imageUrl: "/images/food-comtam.jpg",
    reactions: 86,
    message:
      "🍱 CƠM TẤM SƯỜN NƯỚNG TRƯA NAY — giao Sảnh S1, Sảnh S2 lúc 11h30\nSườn bì 40k · Sườn bì chả 45k · Thêm trứng ốp la 10k · Canh chua 15k\nCả nhà comment món + điểm nhận, chốt đơn 11h15 nha 💕",
    comments: [
      ["Mèo Ú", "Sảnh S2 tầng 12 p.1204 cho 1 sườn bì chả + 1 trứng ốp la, không hành nha chị, sdt 0912345678", 6],
      ["Minh Khôi", "S2 lấy 2 sbc ít cơm nhé chị 0987654321", 9],
      ["Thu Hà", "Còn sườn không chị ơi?", 11],
      ["Quốc Bảo", "Sảnh S1 1 sườn bì + 1 canh chua", 14],
      ["Ngọc Trâm", "Sảnh S1 căn 1502 cho em 2 sườn bì chả, 1 phần không mỡ hành", 18],
      ["Hoàng Nam", "S2 1 sườn bì chả như cũ nha chị", 22],
      ["Bé Na", "Nhìn ngon quá 😍", 25],
      ["Đức Huy", "Sảnh S2 3 sườn bì chả + 3 trứng, giao giúp em trước 11h45", 31],
    ],
  },
  {
    id: "fb-ktx-bundau-chieu",
    source: "ktx",
    hoursAgo: 3,
    imageUrl: "/images/food-bundau.jpg",
    reactions: 142,
    message:
      "Bún đậu mẹt chiều nay giao Hàng rào Khu A + Tòa BA4 lúc 17h30 nha mấy bạn 🥢\nBún đậu đầy đủ 45k · Nem chua rán 15k · Trà đào 20k\nComment tên + tòa, mình gom 1 chuyến cho nhanh.",
    comments: [
      ["Hà Linh", "Hàng rào Khu A lầu 4 p.408 cho em 1 bún đậu đầy đủ + 1 trà đào", 4],
      ["Anh Đức", "Tòa BA4 phòng 302 lấy 2 bún đậu đầy đủ + 1 nem chua rán", 7],
      ["Thanh Tâm", "Giá ship ra Khu B bao nhiêu chị?", 9],
      ["Gia Huy", "BA4 1 bún đậu + 2 nem chua rán, gọi 0932111222 nha", 12],
      ["Phương Vy", "inbox chị nha", 15],
      ["Khánh Linh", "Hàng rào Khu A 1 trà đào thôi được không chị", 20],
      ["Trí Dũng", "Tòa BA4 2 bún đậu đầy đủ, 1 phần ít mắm tôm", 26],
    ],
  },
  {
    id: "fb-page-menu-tuan",
    source: "page",
    hoursAgo: 5,
    imageUrl: "/images/cover-hero.jpg",
    reactions: 64,
    message:
      "📣 Menu tuần này của Cơm Tấm Cô Lan: sườn bì 40k, sườn bì chả 45k, cơm gà xối mỡ 40k. Đặt trước 10h sáng để quán giao đúng giờ trưa. Ship nội khu Ánh Dương & KTX Khu A miễn phí!",
    comments: [
      ["Lan Chi", "Mai cho em 2 cơm gà xối mỡ giao Sảnh S2 nha quán", 30],
      ["Tuấn Kiệt", "Quán có bán buổi tối không ạ?", 45],
      ["Mỹ Duyên", "Thứ 6 đặt 5 sườn bì chả cho văn phòng tầng 3 Tháp B được không ạ", 70],
      ["Văn Long", "Ủng hộ quán 👍", 90],
    ],
  },
  {
    id: "fb-tro-comga-toi",
    source: "tro",
    hoursAgo: 26,
    imageUrl: "/images/food-comga.jpg",
    reactions: 37,
    message:
      "Cơm gà xối mỡ tối nay 40k/hộp, giao Cổng bảo vệ khu trọ lúc 18h. Ai lấy comment số lượng nha!",
    comments: [
      ["Hữu Phúc", "Cổng bảo vệ 2 hộp cơm gà, hẻm 45/12 gọi 0909888777", 5],
      ["Kim Ngân", "1 hộp cơm gà không dưa leo", 8],
      ["Minh Tú", "Cổng bảo vệ 1 cơm gà + 1 trứng ốp la", 13],
      ["Hải Yến", "Hết chưa chị", 40],
    ],
  },
  {
    id: "fb-profile-cam-on",
    source: "profile",
    hoursAgo: 30,
    reactions: 210,
    message: "Cảm ơn cả nhà đã ủng hộ quán tròn 1 năm 🥰 Chúc mọi người cuối tuần vui vẻ!",
    comments: [
      ["Thu Hà", "Chúc mừng chị ạ 🎉", 10],
      ["Quốc Bảo", "Quán ngon lắm luôn", 20],
      ["Ngọc Trâm", "Chúc quán ngày càng đông khách", 35],
    ],
  },
  {
    id: "fb-ktx-tradao",
    source: "ktx",
    hoursAgo: 50,
    imageUrl: "/images/food-tradao.jpg",
    reactions: 58,
    message:
      "🧋 Trà đào cam sả 20k, trà sữa trân châu 30k (size L +5k). Giao Hàng rào Khu A 15h, đặt trước 14h nha!",
    comments: [
      ["Thanh Tâm", "Hàng rào Khu A 2 ly trà đào", 6],
      ["Gia Huy", "1 trà sữa size L ít đá", 9],
      ["Khánh Linh", "Khu A 1 trà đào + 1 trà sữa trân châu", 15],
    ],
  },
  {
    id: "fb-condo-nghi-cn",
    source: "condo",
    hoursAgo: 72,
    reactions: 25,
    message: "Thông báo: Chủ nhật này quán nghỉ 1 hôm nha cả nhà, thứ 2 mở bán lại bình thường ạ 🙏",
    comments: [
      ["Hoàng Nam", "Dạ chị nghỉ ngơi nha", 15],
      ["Mèo Ú", "Thứ 2 nhớ mở sớm nha chị 😆", 40],
    ],
  },
  {
    id: "fb-page-tuyen-ship",
    source: "page",
    hoursAgo: 96,
    reactions: 18,
    message: "Quán cần tuyển 1 bạn ship part-time buổi trưa (11h–13h), ưu tiên sinh viên ở KTX. Inbox Trang để biết thêm nhé!",
    comments: [["Trí Dũng", "Em ở KTX khu B, em inbox rồi ạ", 60]],
  },
];

function toComments(seed: Seed, postTime: number): SocialComment[] {
  return seed.comments.map(([author, text, minutes], i) => ({
    id: `${seed.id}-c${i + 1}`,
    author,
    text,
    createdAt: new Date(postTime + minutes * 60_000).toISOString(),
  }));
}

export function listMockFacebookPosts(now: number = Date.now()): SocialPost[] {
  return SEEDS.map((seed) => {
    const postTime = now - seed.hoursAgo * 3_600_000;
    const comments = toComments(seed, postTime);
    return {
      id: seed.id,
      platform: "FACEBOOK",
      ...SOURCES[seed.source],
      message: seed.message,
      createdAt: new Date(postTime).toISOString(),
      imageUrl: seed.imageUrl,
      commentCount: comments.length,
      reactionCount: seed.reactions,
      comments,
    };
  });
}
