# 🛒 ShoeStore — Website Thương Mại Điện Tử Bán Giày

Website thương mại điện tử bán giày xây dựng bằng **React + Vite**, tập trung vào **Frontend** (thiết kế Kinetic). Dự án đã hoàn thiện đầy đủ luồng mua sắm phía client: tìm kiếm/lọc sản phẩm, xem chi tiết & tồn kho theo size, giỏ hàng + mini cart drawer, mã giảm giá, thanh toán & quản lý đơn hàng mô phỏng, tài khoản & phân quyền route.

> **Về mô phỏng backend:** Frontend gọi các endpoint `/api/...` bằng Fetch API; **MSW** chặn request và trả dữ liệu từ mock database trong trình duyệt, không cần backend riêng. `/dev/api-docs` có ví dụ cho các endpoint đang được hỗ trợ. Đăng ký, đăng nhập, hồ sơ, mật khẩu và sổ địa chỉ đều là fake API; dữ liệu không đồng bộ giữa thiết bị và đây không phải xác thực/backend thật. Không có email đặt lại mật khẩu hay giao dịch thanh toán thật. Mật khẩu được băm bằng **PBKDF2 (Web Crypto)** trong trình duyệt.

---

## 📑 Mục lục

- [Tiến độ tính năng](#-tiến-độ-tính-năng)
- [Công nghệ sử dụng](#-công-nghệ-sử-dụng)
- [Cấu trúc thư mục](#-cấu-trúc-thư-mục)
- [Cài đặt và chạy dự án](#-cài-đặt-và-chạy-dự-án)
- [Quy ước lập trình](#-quy-ước-lập-trình)
- [Đóng góp](#-đóng-góp)

---

## 📊 Tiến độ tính năng

Trạng thái: ✅ Đã hoàn thành · 🚧 Đang phát triển · 📋 Dự kiến triển khai

| Tính năng | Trạng thái | Ghi chú |
| --- | :---: | --- |
| Khởi tạo cấu trúc dự án (Vite + React) | ✅ | Cấu hình chạy được với `npm run dev` |
| Giao diện trang chủ theo thiết kế Kinetic | ✅ | Hero, danh mục có số mẫu động, sản phẩm hot nhất, tabs sản phẩm nổi bật, công nghệ, cam kết, cộng đồng, newsletter |
| Banner & CTA trang chủ liên kết chi tiết | ✅ | Ảnh Hero và khối sản phẩm hot lấy dữ liệu từ API, bấm vào mở đúng `/products/:id` |
| Nội dung trang chủ qua fake API | ✅ | `GET /api/homepage` trả nội dung seed và tự đếm số mẫu theo danh mục; `GET /api/products/hot` chọn sản phẩm mua nhiều nhất từ đơn chưa hủy, fallback theo nhãn bán chạy/đánh giá; UI có trạng thái tải, lỗi và thử lại |
| Đăng ký newsletter qua fake API | ✅ | `POST /api/newsletter/subscriptions` dùng chung cho trang chủ và Footer, chuẩn hóa email, chống trùng trong mock DB, trả mã `WELCOME15`; không gửi email thật và không thay đổi luật coupon |
| Dữ liệu sản phẩm & thương hiệu JSON | ✅ | `src/data/`, 26 sản phẩm thuộc 5 thương hiệu; danh mục và nhãn được chuẩn hóa |
| Giỏ hàng & Mini Cart Drawer (thêm / sửa / xóa) | ✅ | RTK Query gọi fake API có Bearer token; mock DB lưu riêng từng tài khoản, Redux giữ trạng thái giao diện |
| Hoàn tác xóa sản phẩm khỏi giỏ | ✅ | Gọi fake API để khôi phục size, phối màu, số lượng trong 5 giây; hết hiệu lực khi tải lại trang, xóa toàn bộ giỏ hoặc đặt hàng |
| Giao tiếp API & cache danh mục | ✅ | UI lấy sản phẩm/thương hiệu qua Fetch API + RTK Query; MSW trả dữ liệu từ mock DB trong trình duyệt, có trạng thái tải / lỗi / thử lại |
| API Docs & Tester | ✅ | `/dev/api-docs` có ví dụ cho các endpoint mock, bao gồm CRUD sản phẩm/thương hiệu, trang chủ, sản phẩm hot, newsletter, auth, hồ sơ, sổ địa chỉ, giỏ hàng/voucher, tồn kho, thông báo và `GET /api/users` |
| Danh sách yêu thích | ✅ | `WishlistContext`, tích hợp nút tim trên thẻ sản phẩm |
| Sản phẩm đã xem gần đây | ✅ | Lưu tối đa 8 sản phẩm trong LocalStorage; hiển thị ở trang chủ và chi tiết |
| Tìm kiếm, lọc theo thương hiệu, danh mục, giá, size, màu và khuyến mãi | ✅ | `ProductFilter`, đồng bộ toàn bộ tham số lọc/sắp xếp/trang lên URL query |
| Sắp xếp và phân trang sản phẩm | ✅ | `ProductSort`, `Pagination`, tính trên kết quả sau khi lọc |
| Chi tiết sản phẩm (chọn size, phối màu, gallery zoom & lightbox) | ✅ | `ProductGallery`, đồng bộ phối màu qua `?color=` |
| Tồn kho theo size & thông báo khi có hàng | ✅ | `stockService`, trừ tồn khi đặt hàng, đăng ký nhận báo có hàng |
| Checkout nhiều bước & lịch sử đơn hàng (mô phỏng) | ✅ | Thông tin nhận hàng, giao hàng, thanh toán giả lập và xác nhận đơn; không có giao dịch thật |
| Chi tiết đơn hàng (mô phỏng) | ✅ | Xem sản phẩm, phí, địa chỉ nhận và trạng thái đơn |
| Thao tác đơn hàng (mô phỏng) | ✅ | Hủy đơn chờ xử lý, mua lại và cập nhật trạng thái để demo |
| Đăng nhập / Đăng ký & bảo vệ route (mô phỏng) | ✅ | `AuthLayout` hai cột, `ProtectedRoute` kèm điều hướng `next`; đăng nhập/đăng ký/đổi mật khẩu qua fake API, mật khẩu băm PBKDF2 |
| Hồ sơ người dùng (fake API) | ✅ | `PUT /api/auth/profile` yêu cầu Bearer token; kiểm tra email trùng, đồng bộ mock DB và hồ sơ client |
| Sổ địa chỉ giao hàng (fake API) | ✅ | CRUD qua `GET/POST /api/addresses`, `PUT/DELETE /api/addresses/:id`, `PATCH /api/addresses/:id/default`; Bearer token phân quyền theo tài khoản, tự chọn địa chỉ mặc định |
| Quên mật khẩu (fake API) | ✅ | `POST /api/auth/forgot-password`; token demo một lần, hạn 15 phút; không gửi email thật |
| Đặt lại mật khẩu (fake API) | ✅ | `/reset-password`; API xác thực token, hash PBKDF2 và vô hiệu hóa token sau khi dùng |
| Đánh giá sản phẩm | ✅ | Điểm sao trung bình, danh sách nhận xét, form gửi đánh giá lưu LocalStorage |
| Xem nhanh sản phẩm (Quick View) | ✅ | Nút xem nhanh trên ProductCard, modal xem ảnh, chọn size và mua nhanh |
| Hướng dẫn đo kích cỡ giày & bộ tính size tự động | ✅ | `SizeGuideModal`: tính size theo chiều dài chân + bảng quy đổi EU/US/UK/cm |
| Thanh tiến độ Freeship & voucher 1-click | ✅ | Giỏ hàng hiển thị thumbnail, tiến độ freeship 1.5tr và áp mã nhanh |
| Tự động cuộn trang & nút Back to Top | ✅ | `ScrollToTop` khi đổi route và nút nổi `BackToTop` cuộn mượt |
| Áp dụng mã giảm giá (mô phỏng) | ✅ | `couponService` + `CouponInput` + `CouponSuggestions`; giảm giá lưu vào đơn |
| Thông báo nổi (toast) | ✅ | `ToastContext` + `ToastStack`; báo khi thêm vào giỏ, áp mã giảm giá |
| Thông báo trong ứng dụng (fake API) | ✅ | Chuông trên Navbar kèm số chưa đọc, trang `/notifications`; dữ liệu theo tài khoản qua RTK Query, đánh dấu đã đọc/xóa từng mục, lọc chưa đọc, đồng bộ đa tab bằng polling + storage event. Server tự sinh khi đặt, hủy, đổi trạng thái đơn hoặc gửi yêu cầu trả hàng |
| So sánh sản phẩm | ✅ | Tick chọn trên ProductCard, tối đa 4 sản phẩm; trang `/compare` dạng bảng, badge trên Navbar |
| Gợi ý sản phẩm liên quan | ✅ | Ở trang chi tiết, chấm điểm theo thương hiệu, danh mục và nhãn chung |
| Autocomplete tìm kiếm + lịch sử tìm kiếm & menu mobile | ✅ | Gợi ý khi gõ, điều hướng bằng bàn phím, lưu 5 từ khóa gần nhất; drawer mobile trên Navbar |
| Trợ năng (Accessibility) & xử lý lỗi runtime | ✅ | `useFocusTrap` + `aria-modal` cho Modal/Drawer/Lightbox, skip-to-content link, `ErrorBoundary`, `Loading` |
| Kết nối API backend thật + xác thực (JWT) | 📋 | Thay nội dung các hàm trong `services/` |

---

## 🧰 Công nghệ sử dụng

| Công nghệ | Vai trò |
| --- | --- |
| [React](https://react.dev/) | Thư viện xây dựng giao diện (phiên bản theo `package.json`) |
| [Vite](https://vite.dev/) | Công cụ build và dev server |
| [React Router](https://reactrouter.com/) | Điều hướng giữa các trang |
| [Redux Toolkit](https://redux-toolkit.js.org/) + React Redux | RTK Query gọi cart API; Redux giữ cache giao diện và trạng thái drawer |
| [RTK Query](https://redux-toolkit.js.org/rtk-query/overview) + Fetch API | Gọi API sản phẩm / thương hiệu, cache response và quản lý trạng thái request |
| [MSW](https://mswjs.io/docs/integrations/browser/) | Giả lập HTTP bằng Service Worker, dùng lại router `mockApi.js` |
| [Context API](https://react.dev/learn/scaling-up-with-reducer-and-context) | Yêu thích, tài khoản và các trạng thái dùng chung còn lại |
| CSS thuần + CSS Variables | Biến giao diện, responsive |
| Google Fonts | Be Vietnam Pro (toàn bộ giao diện), Material Symbols (icon) |
| JSON + LocalStorage | Mô phỏng dữ liệu và lưu trữ phía người dùng |

> Dự án dùng **Fetch API** thông qua `fetchBaseQuery` của RTK Query, không dùng Axios. Mock API được bật cho cả dev và bản build demo; mở bằng **localhost hoặc HTTPS** để Service Worker hoạt động.

---

## 📂 Cấu trúc thư mục

```text
FE_Project/
├── public/                  # Tài nguyên tĩnh (tham chiếu bằng đường dẫn /...)
│   ├── images/
│   │   ├── shoes/           #   Ảnh giày
│   │   ├── banners/         #   Ảnh banner trang chủ
│   │   └── brands/          #   Logo thương hiệu
│   └── favicon.ico
│
├── src/
│   ├── components/          # Component tái sử dụng, chia theo nhóm
│   │   ├── common/          #   Modal, Pagination, Loading, ErrorBoundary, ProtectedRoute, SearchAutocomplete, Skeleton, Toast, BackToTop, ScrollToTop
│   │   ├── layout/          #   Navbar, Footer, MainLayout, AuthLayout
│   │   ├── home/            #   8 section trang chủ (hero, danh mục, sản phẩm hot, tabs nổi bật, công nghệ, cam kết, cộng đồng, newsletter)
│   │   ├── product/         #   ProductCard, ProductFilter, ProductSort, ProductGallery, ProductReviews, QuickViewModal, SizeGuideModal, RelatedProducts, RecentlyViewed
│   │   ├── compare/         #   CompareTable
│   │   └── cart/            #   CartItem, CartSummary, MiniCartDrawer, CouponInput, CouponSuggestions, FreeShippingProgress
│   │
│   ├── pages/               # Các trang chính của website
│   │   ├── Home.jsx             # Trang chủ
│   │   ├── Products.jsx         # Danh sách sản phẩm (tìm kiếm, lọc, sắp xếp, phân trang)
│   │   ├── ProductDetail.jsx    # Chi tiết sản phẩm (size, màu, tồn kho, đánh giá)
│   │   ├── Cart.jsx             # Giỏ hàng
│   │   ├── Checkout.jsx         # Thanh toán (mô phỏng)
│   │   ├── Wishlist.jsx         # Sản phẩm yêu thích
│   │   ├── Compare.jsx          # So sánh sản phẩm
│   │   ├── Login.jsx            # Đăng nhập (mô phỏng)
│   │   ├── Register.jsx         # Đăng ký (mô phỏng)
│   │   ├── ForgotPassword.jsx   # Quên mật khẩu (mô phỏng)
│   │   ├── ResetPassword.jsx    # Đặt lại mật khẩu (mô phỏng)
│   │   ├── Profile.jsx          # Hồ sơ người dùng
│   │   ├── Addresses.jsx        # Sổ địa chỉ giao hàng
│   │   ├── Orders.jsx           # Lịch sử đơn hàng
│   │   ├── OrderDetail.jsx      # Chi tiết & thao tác đơn hàng
│   │   ├── Notifications.jsx    # Thông báo trong ứng dụng
│   │   └── NotFound.jsx         # Trang 404
│   │
│   ├── context/             # Trạng thái dùng chung
│   │   ├── CartContext.jsx          # Hook `useCart` đọc / dispatch Redux
│   │   ├── WishlistContext.jsx      # Yêu thích (`useWishlist`)
│   │   ├── CompareContext.jsx       # So sánh sản phẩm (`useCompare`)
│   │   ├── AuthContext.jsx          # Tài khoản mô phỏng (`useAuth`)
│   │   ├── AddressContext.jsx       # Sổ địa chỉ (`useAddresses`)
│   │   ├── NotificationContext.jsx  # Thông báo (`useNotifications`)
│   │   ├── RecentlyViewedContext.jsx# Đã xem gần đây (`useRecentlyViewed`)
│   │   └── ToastContext.jsx         # Toast nổi (`useToast`)
│   │
│   ├── hooks/               # React Hook tự viết
│   │   ├── useCatalog.js        # Đọc danh mục đã cache trong Redux bằng RTK Query
│   │   ├── useLocalStorage.js   # Đồng bộ state với LocalStorage
│   │   ├── useDebounce.js       # Debounce cho ô tìm kiếm
│   │   ├── useDocumentTitle.js  # Cập nhật tiêu đề tab theo trang
│   │   ├── useFocusTrap.js      # Giữ vòng Tab trong Modal / Drawer / Lightbox
│   │   ├── useScrollReveal.js   # Hiệu ứng hiện phần tử khi cuộn
│   │   ├── useSearchHistory.js  # Lưu / xóa lịch sử từ khóa tìm kiếm
│   │   └── useNewsletterSubscription.js # Luồng đăng ký newsletter dùng chung qua fake API
│   │
│   ├── services/            # Truy xuất và xử lý dữ liệu
│   │   ├── productService.js    # RTK Query endpoints gọi GET products / brands
│   │   ├── homepageService.js   # RTK Query trang chủ, sản phẩm hot và đăng ký newsletter
│   │   ├── cartApi.js           # RTK Query giỏ hàng, coupon và mutations
│   │   ├── authService.js       # Đăng ký, đăng nhập, hồ sơ và mật khẩu qua fake API
│   │   ├── addressService.js    # Sổ địa chỉ qua fake API
│   │   ├── notificationService.js # RTK Query thông báo theo tài khoản
│   │   ├── apiConfig.js         # Cấu hình API base URL và MSW
│   │   ├── mockApi.js           # Router, seed nội dung trang chủ và mock database chạy trong browser
│   │   ├── cartService.js       # Tính tổng tiền, số lượng
│   │   ├── couponService.js     # Kiểm tra và tính giảm giá mã voucher
│   │   ├── orderService.js      # Lưu / đọc / cập nhật đơn hàng (LocalStorage)
│   │   ├── reviewService.js     # Lưu / đọc đánh giá sản phẩm
│   │   └── stockService.js      # Tồn kho theo size & đăng ký báo có hàng
│   │
│   ├── store/               # Redux store và trạng thái giao diện giỏ hàng
│   ├── mocks/               # MSW browser worker, kết nối request với mockApi.js
│   ├── data/                # Dữ liệu JSON mô phỏng
│   │   ├── products.json        # Danh sách giày
│   │   ├── brands.json          # Thương hiệu
│   │   └── homepage.json        # Seed nội dung trang chủ cho fake API, UI không import trực tiếp
│   │
│   ├── utils/               # Hàm tiện ích dùng chung
│   │   ├── formatPrice.js       # Định dạng tiền VND
│   │   ├── productLabels.js     # Nhãn badge / trạng thái sản phẩm
│   │   ├── validators.js        # Kiểm tra email, số điện thoại...
│   │   └── constants.js         # Hằng số (khóa LocalStorage, đơn vị tiền)
│   │
│   ├── styles/              # CSS toàn cục, biến giao diện, responsive
│   │   ├── variables.css
│   │   ├── global.css
│   │   └── responsive.css
│   │
│   ├── App.jsx              # Định nghĩa routes (kèm lazy loading)
│   └── main.jsx             # Điểm khởi động, bọc các Provider
│
├── index.html               # HTML gốc (Vite)
├── package.json
├── vite.config.js           # Cấu hình Vite
├── .gitignore
└── README.md
```

**Lưu ý:**

- Component dạng thư mục (ví dụ `ProductCard/`) chứa `ProductCard.jsx` và `ProductCard.css` riêng.
- `package-lock.json` được tạo tự động khi chạy `npm install`.

---

## 🚀 Cài đặt và chạy dự án

### Yêu cầu

- **Node.js**: dùng **22.13 trở lên** để chạy dependencies và test runner (kiểm tra bằng `node -v`).

### Các bước

```bash
# 1. Clone dự án
git clone https://github.com/H-Thanh0603/FE_Project.git
cd FE_Project

# 2. Cài đặt dependencies
npm install

# 3. Chạy môi trường phát triển
npm run dev
```

Sau đó mở địa chỉ mà Vite hiển thị trên terminal — thông thường là **http://localhost:5173**.

### Lệnh khác

| Lệnh | Chức năng |
| --- | --- |
| `npm run dev` | Dev server với hot-reload |
| `npm run build` | Build bản production vào `dist/` |
| `npm run preview` | Xem trước bản build production |
| `npm test` | Kiểm tra giỏ hàng, Fetch API, cache, auth và fake API |

### Kiểm tra API và Redux trong 1 phút

1. Chạy `npm run dev`, mở `/products` hoặc trang chủ.
2. Đăng nhập, mở DevTools → Network → Fetch/XHR: xem `GET /api/products`, `GET /api/brands`, `GET /api/homepage`, `GET /api/products/hot` và `GET /api/cart` trả JSON với status `200` qua Service Worker.
3. Thêm/cập nhật/xóa sản phẩm: các request `/api/cart/*` dùng Bearer token; giỏ hàng và coupon được lưu trong mock DB theo tài khoản.
4. Gửi form newsletter ở trang chủ hoặc Footer để xem `POST /api/newsletter/subscriptions`: email được chuẩn hóa, lưu một lần trong `newsletterSubscribers` và trả `promoCode: "WELCOME15"`. Không có email thật nào được gửi; mã ưu đãi dùng đúng luật coupon hiện có.
5. Tải lại trang: giỏ hàng, đăng ký newsletter và các dữ liệu API khác được tải lại từ fake API; dữ liệu không đồng bộ giữa thiết bị hay trình duyệt khác.

Luồng dữ liệu: component → hook/RTK Query (`useCatalog`, `homepageService`) → Fetch API → MSW → router `mockApi.js` → JSON / LocalStorage. `CatalogGate` tải trước danh mục; trang chủ tự hiển thị trạng thái đang tải, lỗi và nút **Thử lại** khi một trong các API trang chủ / danh mục / sản phẩm hot thất bại.

`src/data/homepage.json` là seed nội dung cho `GET /api/homepage`; `src/data/products.json` và `src/data/brands.json` là seed cho mock DB, không phải dữ liệu UI đọc trực tiếp. Số mẫu theo danh mục được tính từ `db.products`. `GET /api/products/hot` cộng `quantity` theo đơn hàng chưa hủy và không thanh toán lỗi; nếu chưa có đơn thì chọn theo nhãn `bestseller`, rating và lượt đánh giá. Đăng ký newsletter mới lưu email nguồn `homepage`/`footer`, gửi lại cùng email trả trạng thái đã đăng ký trước đó.

Thêm sản phẩm mới hoặc đổi đường dẫn ảnh trong `src/data/products.json` sẽ tự đồng bộ vào mock database LocalStorage khi API được gọi; không cần sửa `mockApi.js` hay tăng phiên bản catalog cho từng thay đổi. Ảnh đã PATCH trực tiếp qua API vẫn được giữ lại nếu khác với giá trị nguồn. Sản phẩm đã xóa qua API không tự được thêm lại.

Để tự gửi request, mở `http://localhost:5173/dev/api-docs` và đăng nhập công cụ bằng `admin` / `12345`. Dropdown có ví dụ cho các route/method đang được mock; các ví dụ cần phiên người dùng tự điền Bearer token nếu có. Có thể sửa endpoint, headers và body JSON trước khi bấm **Gửi request**. Có CRUD sản phẩm (`/api/products`) và thương hiệu (`/api/brands`); xóa thương hiệu đang được sản phẩm tham chiếu sẽ bị từ chối. Thay đổi thành công được lưu trong mock DB LocalStorage và làm mới cache danh mục đang mở. `src/data/products.json` và `src/data/brands.json` là seed ban đầu để khởi tạo mock DB, không phải dữ liệu UI đọc trực tiếp: ứng dụng đọc danh mục qua API. Thay đổi API tồn tại trong trình duyệt hiện tại; xóa dữ liệu website sẽ khởi tạo lại DB từ seed. `GET /api/users` trả hồ sơ các tài khoản đã đăng ký (id, tên, email, số điện thoại, ngày tạo), không trả password/hash. API Docs và dữ liệu đều chỉ phục vụ demo phía frontend, không dùng với dữ liệu thật.

---

## 📐 Quy ước lập trình

- **Component**: đặt tên `PascalCase`; component lớn đặt trong thư mục riêng kèm file CSS cùng tên.
- **Hook / hàm tiện ích**: `camelCase`; tên hook luôn bắt đầu bằng `use`.
- **Context**: tách `Provider` và custom hook (ví dụ `useCart()`) để component chỉ dùng hook, không import context trực tiếp.
- **Dữ liệu danh mục**: component dùng `useCatalog`, dữ liệu được tải qua các endpoint trong `services/productService.js`; không import JSON sản phẩm trực tiếp vào component.
- **Dữ liệu trang chủ**: component nhận nội dung từ `GET /api/homepage` qua `homepageService`; không import trực tiếp `homepage.json`. Hero và khối sản phẩm hot lấy thông tin sản phẩm từ danh mục / `GET /api/products/hot`.
- **Catalog**: mỗi sản phẩm có một `category` chính (`running`, `streetwear`, `basketball`, `limited`) và mảng `tags` riêng cho nhãn như `new`, `bestseller`, `sale`; ảnh chưa có dùng chuỗi rỗng và hiển thị placeholder.
- **LocalStorage**: chỉ dùng khóa khai báo trong `utils/constants.js`.
- **Style**: dùng CSS Variables trong `styles/variables.css`, tránh hardcode màu và khoảng cách.
- **Tài nguyên tĩnh**: ảnh giày đặt trong `public/images/shoes/`, tham chiếu bằng `/images/shoes/ten-anh.jpg`.

---

## 🤝 Đóng góp

1. Tạo branch mới từ `main`: `git checkout -b feature/ten-tinh-nang`
2. Commit với thông điệp rõ ràng: `git commit -m "feat: thêm lọc sản phẩm theo khoảng giá"`
3. Push và tạo Pull Request để review trước khi merge.
