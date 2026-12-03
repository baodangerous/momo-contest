export type SocialPlatform = "FACEBOOK" | "ZALO" | "INSTAGRAM" | "TIKTOK";

/**
 * Bài viết lấy về bằng cách nào:
 * - PAGE: bài trên Trang (fanpage) — đọc qua Graph API sau khi người bán cấp quyền
 * - GROUP: bài trong nhóm — Meta đã đóng Groups API (v19, 2024), nên đồng bộ qua tiện ích Chrome
 * - PROFILE: trang cá nhân — chỉ để người bán thấy đủ bài, thường không phải bài bán hàng
 */
export type PostSourceType = "PAGE" | "GROUP" | "PROFILE";

export interface MomoUser {
  /** ID định danh quán trên server (cookie tt_shop_uid) khi đăng nhập không cần Fanpage */
  shopId?: string;
  name: string;
  phoneMasked: string;
  shopName: string;
  /** true khi tài khoản được tạo từ đăng nhập thật (Facebook OAuth hoặc tài khoản chủ quán) */
  isReal?: boolean;
}

export interface FacebookPageSummary {
  id: string;
  name: string;
  followersCount?: number;
  avatarUrl?: string;
}

export interface SocialConnection {
  platform: SocialPlatform;
  accountName: string;
  /** ID tài khoản Facebook thật (dùng để tách dữ liệu giữa các người dùng) */
  accountId?: string;
  /** Danh sách Fanpage người dùng đang quản lý */
  pages?: FacebookPageSummary[];
  /** MOCK: dữ liệu giả lập để demo; LIVE: đã đăng nhập Facebook thật qua OAuth */
  mode: "MOCK" | "LIVE";
  connectedAt: string;
}

export interface SocialComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
  /** ID bình luận cha nếu đây là reply trong cùng thread */
  parentCommentId?: string;
  /** true nếu bình luận do chính chủ bài đăng viết (xác nhận / báo hết món) */
  isPostAuthor?: boolean;
  /** Hash nội dung đã chuẩn hóa để phát hiện bình luận bị sửa */
  editHash?: string;
}

export interface PostMenuChip {
  name: string;
  unitPrice: number;
  defaultUnit?: string;
  aliases?: string[];
  soldOut?: boolean;
}

export interface SocialPost {
  id: string;
  platform: SocialPlatform;
  sourceType: PostSourceType;
  sourceName: string;
  sourceDetail?: string; // VD: "12K thành viên"
  /** ID Fanpage sở hữu bài viết (khi sourceType === "PAGE") */
  pageId?: string;
  message: string;
  createdAt: string; // ISO
  permalink?: string;
  imageUrl?: string;
  /** Danh sách ảnh chụp màn hình / ảnh menu đính kèm (Multi-Screenshot Stitcher) */
  menuImages?: string[];
  /** Thực đơn đã nhận diện / chủ quán xác nhận giá (3-Second Menu Verification) */
  detectedMenu?: PostMenuChip[];
  commentCount: number;
  reactionCount: number;
  /** Nguồn nhập bài: Graph API thật, Chrome Extension v2, hoặc nhập trực tiếp / soạn nhanh */
  importedVia?: "GRAPH_API" | "EXTENSION" | "MANUAL" | "COMPOSER";
  /** Tự động bóc đơn ngay khi có bình luận mới cho riêng bài này (mặc định true) */
  autoSync?: boolean;
  /** Danh sách bình luận đã kéo về hoặc nhập kèm theo bài */
  comments?: SocialComment[];
}

export interface TinTingSession {
  momoUser: MomoUser;
  connections: SocialConnection[];
}
