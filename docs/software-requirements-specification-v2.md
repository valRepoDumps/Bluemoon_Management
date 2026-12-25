# Đặc tả Yêu cầu Phần mềm (SRS) - Phiên bản 2

## 1. Thông tin tài liệu

| Hạng mục | Thông tin |
|---|---|
| Tên dự án | Bluemoon Management |
| Tài liệu | Software Requirements Specification (SRS) |
| Phiên bản | 2 |
| Ngôn ngữ tài liệu | Tiếng Việt |
| Trạng thái | Cập nhật theo mã nguồn, route, giao diện và schema đang triển khai |

**Lịch sử phiên bản**

| Phiên bản | Mục đích |
|---|---|
| 2 | Cập nhật use case, đặc tả hành vi, quy tắc xác thực và mô tả cơ sở dữ liệu theo mã nguồn hiện hành |

Kho repository không chứa tài liệu SRS V1 hoặc đặc tả use case trước đó tại thời điểm kiểm tra. Tài liệu này mô tả trạng thái hiện hành của ứng dụng; không suy đoán các chức năng chưa xuất hiện trong mã nguồn.

## 2. Giới thiệu và phạm vi

### 2.1 Mục đích

Tài liệu mô tả các use case, luồng nghiệp vụ, quy tắc xác thực dữ liệu và mô tả cơ sở dữ liệu của hệ thống Bluemoon Management theo trạng thái triển khai hiện tại.

### 2.2 Phạm vi hệ thống

Ứng dụng web quản lý chung cư hiện hỗ trợ:

- Đăng nhập và đăng xuất.
- Đổi mật khẩu.
- Xem trang dashboard.
- Xem danh sách hộ gia đình và cư dân.
- Thêm hộ gia đình cùng cư dân chủ hộ.
- Xem danh sách khoản phí, trạng thái thanh toán và bộ lọc.
- Thêm khoản phí cho một hộ gia đình.
- Quản lý đợt đóng góp, gồm xem danh sách, tạo và xóa đợt chưa có khoản đóng góp.

Route `/register` chỉ hiển thị nội dung placeholder “Register page” và không phải chức năng đăng ký tài khoản đang hoạt động.

### 2.3 Các actor

| Actor | Vai trò trong hệ thống | Quyền được xác nhận |
|---|---|---|
| Người dùng chưa đăng nhập | Tài khoản truy cập trang đăng nhập | Đăng nhập |
| `ADMIN` | Quản trị viên | Đăng nhập, đăng xuất, đổi mật khẩu, truy cập dashboard, xem/thêm hộ gia đình, xem/lọc/thêm khoản phí, quản lý đợt đóng góp |
| `MANAGER` | Quản lý | Đăng nhập, đăng xuất, đổi mật khẩu, truy cập dashboard, xem/thêm hộ gia đình, xem/lọc/thêm khoản phí, quản lý đợt đóng góp |
| `STAFF` | Nhân viên | Đăng nhập, đăng xuất, đổi mật khẩu, truy cập dashboard, xem/thêm hộ gia đình, xem/lọc/thêm khoản phí, quản lý đợt đóng góp |

Các use case xem dữ liệu chỉ yêu cầu một phiên đã đăng nhập hợp lệ. Việc thêm hộ gia đình hoặc khoản phí được giới hạn cho `ADMIN`, `MANAGER` và `STAFF`.
Các use case UC-05 và UC-07 truy xuất dữ liệu sau khi xác thực phiên nhưng không kiểm tra riêng vai trò trong service; danh mục actor hiện hành vẫn là ba vai trò hợp lệ được khai báo bởi ứng dụng.
Với UC-10, thao tác tạo hoặc xóa đợt được giới hạn cho `ADMIN`, `MANAGER` và `STAFF`; truy vấn danh sách chỉ yêu cầu phiên hợp lệ.

## 3. Phân rã use case

### 3.1 Sơ đồ use case

```mermaid
flowchart LR
    unauthenticated["Người dùng chưa đăng nhập"]
    admin["ADMIN"]
    manager["MANAGER"]
    staff["STAFF"]

    uc01["UC-01 Đăng nhập"]
    uc02["UC-02 Đăng xuất"]
    uc03["UC-03 Đổi mật khẩu"]
    uc04["UC-04 Xem bảng điều khiển"]
    uc05["UC-05 Xem danh sách hộ gia đình"]
    uc06["UC-06 Thêm hộ gia đình"]
    uc07["UC-07 Xem danh sách khoản phí"]
    uc08["UC-08 Lọc khoản phí"]
    uc09["UC-09 Thêm khoản phí"]
    uc10["UC-10 Quản lý đợt đóng góp"]

    unauthenticated --> uc01

    admin --> uc02
    admin --> uc03
    admin --> uc04
    admin --> uc05
    admin --> uc06
    admin --> uc07
    admin --> uc08
    admin --> uc09
    admin --> uc10

    manager --> uc02
    manager --> uc03
    manager --> uc04
    manager --> uc05
    manager --> uc06
    manager --> uc07
    manager --> uc08
    manager --> uc09
    manager --> uc10

    staff --> uc02
    staff --> uc03
    staff --> uc04
    staff --> uc05
    staff --> uc06
    staff --> uc07
    staff --> uc08
    staff --> uc09
    staff --> uc10

    uc07 --> uc08
```

### 3.2 Danh sách use case

| ID | Tên use case | Actor | Trạng thái triển khai |
|---|---|---|---|
| UC-01 | Đăng nhập | Người dùng chưa đăng nhập | Đã triển khai |
| UC-02 | Đăng xuất | `ADMIN`, `MANAGER`, `STAFF` | Đã triển khai |
| UC-03 | Đổi mật khẩu | `ADMIN`, `MANAGER`, `STAFF` | Đã triển khai |
| UC-04 | Xem bảng điều khiển | `ADMIN`, `MANAGER`, `STAFF` | Hiển thị dữ liệu mock ở một số phần |
| UC-05 | Xem danh sách hộ gia đình | `ADMIN`, `MANAGER`, `STAFF` | Đã lấy dữ liệu từ cơ sở dữ liệu |
| UC-06 | Thêm hộ gia đình | `ADMIN`, `MANAGER`, `STAFF` | Đã triển khai |
| UC-07 | Xem danh sách khoản phí | `ADMIN`, `MANAGER`, `STAFF` | Đã lấy dữ liệu từ cơ sở dữ liệu |
| UC-08 | Lọc khoản phí | `ADMIN`, `MANAGER`, `STAFF` | Đã triển khai trên giao diện |
| UC-09 | Thêm khoản phí | `ADMIN`, `MANAGER`, `STAFF` | Đã triển khai |
| UC-10 | Quản lý đợt đóng góp | `ADMIN`, `MANAGER`, `STAFF` | Đã triển khai; không xóa đợt đã có đóng góp |

## 4. Đặc tả use case

### UC-01: Đăng nhập

- **Use Case ID:** UC-01
- **Use Case Name:** Đăng nhập
- **Actor:** Người dùng chưa đăng nhập
- **Description:** Xác thực email và mật khẩu, tạo phiên đăng nhập và chuyển người dùng đến trang dashboard.
- **Preconditions:** Người dùng đang truy cập `/login`; tài khoản tồn tại, chưa bị đánh dấu `deleted_at`, và mật khẩu hợp lệ.
- **Trigger:** Người dùng nhấn nút “Đăng nhập”.

**Main Success Flow**

1. Hệ thống hiển thị trường email và mật khẩu.
2. Người dùng nhập email và mật khẩu.
3. Người dùng gửi biểu mẫu.
4. Hệ thống loại bỏ khoảng trắng đầu/cuối email và chuyển email sang chữ thường.
5. Hệ thống kiểm tra email và mật khẩu bằng quy tắc xác thực đã định nghĩa.
6. Hệ thống xác thực bcrypt mật khẩu với người dùng đang hoạt động.
7. Hệ thống tạo token phiên ngẫu nhiên 64 ký tự hex, băm SHA-256 trước khi lưu vào bảng `sessions`.
8. Phiên mới có thời hạn 24 giờ.
9. Hệ thống đặt cookie `bluemoon_session` bằng `Set-Cookie` với `HttpOnly`, `Path=/`, `SameSite=Lax` và `Max-Age=86400`; cookie sử dụng `Secure` khi môi trường là production.
10. Hệ thống làm mới cache xác thực và chuyển người dùng đến `/dashboard`.

**Alternative Flows**

- **A1 — Thiếu email hoặc mật khẩu:** Hệ thống dừng xử lý và hiển thị “Vui lòng nhập đầy đủ email và mật khẩu.”
- **A2 — Email sai định dạng:** Hệ thống dừng xử lý và hiển thị “Định dạng email không hợp lệ.”
- **A3 — Email không tồn tại, tài khoản bị xóa mềm hoặc mật khẩu không khớp:** Hệ thống hiển thị “Email hoặc mật khẩu không chính xác.”

**Exception Flows**

- **E1 — Yêu cầu không cùng origin:** Hệ thống trả về “Yêu cầu không hợp lệ.”
- **E2 — Không có request event:** Hệ thống trả về “Không thể xử lý yêu cầu đăng nhập.”
- **E3 — Lỗi cơ sở dữ liệu hoặc lỗi máy chủ:** Hệ thống ghi log và hiển thị “Lỗi hệ thống khi đăng nhập. Vui lòng thử lại sau.” Nếu lỗi xảy ra trong phần gọi client ngoài server function, giao diện hiển thị “Không thể kết nối đến máy chủ. Vui lòng thử lại.”

**Postconditions**

- Một bản ghi `sessions` hợp lệ được tạo.
- Cookie phiên được đặt trong trình duyệt.
- Người dùng được chuyển đến `/dashboard`.

**Business Rules / Validation Rules**

- Email phải khớp định dạng cơ bản `^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$`.
- Email được chuẩn hóa bằng `trim().toLowerCase()`.
- Phiên hết hạn sau 24 giờ.
- Cookie chỉ chứa token phiên thô phía trình duyệt; cơ sở dữ liệu chỉ lưu token đã băm.

### UC-02: Đăng xuất

- **Use Case ID:** UC-02
- **Use Case Name:** Đăng xuất
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`
- **Description:** Kết thúc phiên hiện tại và xóa cookie phiên khỏi trình duyệt.
- **Preconditions:** Người dùng truy cập giao diện đã đăng nhập; nút đăng xuất có sẵn trên thanh điều hướng hoặc dashboard.
- **Trigger:** Người dùng nhấn “Đăng xuất”.

**Main Success Flow**

1. Hệ thống đọc cookie `bluemoon_session` trong request.
2. Hệ thống băm token thô bằng SHA-256.
3. Hệ thống xóa bản ghi `sessions` có token đã băm tương ứng.
4. Hệ thống đặt cookie rỗng với `HttpOnly`, `Path=/`, `SameSite=Lax`, `Max-Age=0` và `Expires=Thu, 01 Jan 1970 00:00:00 GMT`.
5. Hệ thống làm mới cache xác thực.
6. Hệ thống chuyển người dùng đến `/login`.

**Alternative Flows**

- **A1 — Không tìm thấy cookie phiên:** Hệ thống vẫn tạo cookie đã hết hạn để xóa cookie phía trình duyệt.
- **A2 — Phiên không tồn tại hoặc đã hết hạn:** Hệ thống vẫn đặt cookie đã hết hạn và chuyển về `/login`.

**Exception Flows**

- **E1 — Yêu cầu không cùng origin:** `logoutServer` không thực hiện đăng xuất và trả về `false`.
- **E2 — Lỗi truy xuất hoặc xóa session:** `logoutServer` vẫn cố gắng đặt cookie đã hết hạn, làm mới cache xác thực và chuyển hướng client đến `/login`.

**Postconditions**

- Bản ghi phiên hiện tại không còn trong cơ sở dữ liệu khi request truy cập được phiên hợp lệ.
- Cookie phía trình duyệt bị xóa hoặc hết hạn.
- Người dùng được chuyển đến trang đăng nhập.

**Business Rules / Validation Rules**

- Không có use case xóa tài khoản người dùng hoặc dữ liệu nghiệp vụ trong luồng đăng xuất.
- Token phiên chỉ được xử lý qua giá trị cookie hợp lệ gồm 64 ký tự hex.

### UC-03: Đổi mật khẩu

- **Use Case ID:** UC-03
- **Use Case Name:** Đổi mật khẩu
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`
- **Description:** Xác thực mật khẩu hiện tại, áp dụng chính sách mật khẩu, cập nhật mật khẩu và xoay phiên đăng nhập.
- **Preconditions:** Phiên đăng nhập hợp lệ; trang `/change-password` được truy cập; người dùng đang hoạt động, không có `deleted_at`.
- **Trigger:** Người dùng nhấn “Cập nhật mật khẩu”.

**Main Success Flow**

1. Hệ thống hiển thị email tài khoản hiện tại.
2. Người dùng nhập mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu mới.
3. Giao diện kiểm tra đủ ba trường.
4. Giao diện kiểm tra xác nhận mật khẩu khớp.
5. Giao diện kiểm tra mật khẩu mới khác mật khẩu hiện tại.
6. Giao diện và service kiểm tra chính sách mật khẩu mới.
7. Service xác thực mật khẩu hiện tại bằng bcrypt.
8. Hệ thống cập nhật `users.password_hash` và `users.updated_at` trong transaction.
9. Hệ thống xóa toàn bộ session hiện có của người dùng.
10. Hệ thống tạo phiên mới và đặt cookie `bluemoon_session` mới.
11. Giao diện hiển thị “Đổi mật khẩu thành công.”; trang không tự chuyển hướng sau khi thành công.

**Alternative Flows**

- **A1 — Thiếu một hoặc nhiều trường:** “Vui lòng điền đầy đủ tất cả các trường mật khẩu.”
- **A2 — Xác nhận không khớp:** “Xác nhận mật khẩu mới không khớp.”
- **A3 — Mật khẩu mới giống mật khẩu hiện tại:** “Mật khẩu mới phải khác mật khẩu hiện tại.”
- **A4 — Mật khẩu mới quá ngắn:** “Mật khẩu mới phải có ít nhất 8 ký tự.”
- **A5 — Mật khẩu mới vượt 72 byte UTF-8:** “Mật khẩu mới không được vượt quá 72 byte.”
- **A6 — Thiếu chữ cái hoặc chữ số:** “Mật khẩu mới phải bao gồm cả chữ cái và chữ số.”
- **A7 — Mật khẩu hiện tại không chính xác:** “Mật khẩu hiện tại không chính xác.”

**Exception Flows**

- **E1 — Phiên hết hạn hoặc không hợp lệ:** Service trả về mã 1003; giao diện làm mới cache xác thực và chuyển đến `/login`.
- **E2 — Yêu cầu không cùng origin:** “Yêu cầu không hợp lệ.”
- **E3 — Không có request event:** “Không thể xử lý yêu cầu đổi mật khẩu.”
- **E4 — Lỗi kết nối hoặc server:** Giao diện hiển thị “Không thể kết nối đến máy chủ. Vui lòng thử lại.” hoặc “Lỗi hệ thống khi đổi mật khẩu. Vui lòng thử lại sau.”

**Postconditions**

- `password_hash` và `updated_at` của người dùng được cập nhật.
- Tất cả session cũ của người dùng bị xóa.
- Phiên mới được tạo và đặt vào cookie.
- Trên giao diện, ba trường mật khẩu được xóa sau khi thành công.

**Business Rules / Validation Rules**

- Mật khẩu mới tối thiểu 8 ký tự.
- Mật khẩu mới tối đa 72 byte UTF-8.
- Mật khẩu mới phải chứa ít nhất một chữ cái và một chữ số.
- Mật khẩu mới không được trùng mật khẩu hiện tại.
- Password hashing dùng bcrypt.

### UC-04: Xem bảng điều khiển

- **Use Case ID:** UC-04
- **Use Case Name:** Xem bảng điều khiển
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`
- **Description:** Hiển thị thông tin tài khoản, điều hướng và các vùng quản lý/dashboard; một số dữ liệu trong trang là mock.
- **Preconditions:** Phiên đăng nhập hợp lệ.
- **Trigger:** Người dùng truy cập `/dashboard` hoặc được chuyển hướng đến trang sau khi đăng nhập.

**Main Success Flow**

1. Hệ thống xác thực phiên đăng nhập.
2. Hệ thống hiển thị tên người dùng và vai trò.
3. Hệ thống hiển thị nút “Đổi mật khẩu” và “Đăng xuất”.
4. Hệ thống hiển thị danh sách hộ gia đình dạng mock, khoản phí quá hạn/chưa đóng dạng mock, đợt đóng góp đang mở dạng mock và khối báo cáo/thống kê dạng mock.
5. Người dùng có thể nhấn một dòng hộ gia đình để mở hoặc thu gọn chi tiết mock khi có quyền.

**Alternative Flows**

- **A1 — Vai trò không thuộc `ADMIN`, `MANAGER`, `STAFF`:** Hệ thống không mở chi tiết mock và hiển thị “Bạn không có quyền mở rộng thông tin chi tiết hộ gia đình này.” Sau khoảng 3,5 giây thông báo được xóa.
- **A2 — Phiên không hợp lệ:** Trang dùng `requireUserQuery` để chuyển hướng đến `/login`.

**Exception Flows**

- Hệ thống không gọi cơ sở dữ liệu để tạo dữ liệu dashboard trong trang hiện tại.
- Không có thông báo lỗi dữ liệu dashboard được định nghĩa cho phần mock.

**Postconditions**

- Trang dashboard được hiển thị với dữ liệu tài khoản và dữ liệu mock hiện hành.

**Business Rules / Validation Rules**

- `checkPermission` cho phép vai trò `ADMIN`, `MANAGER`, `STAFF` mở chi tiết hộ gia đình mock.
- Các phần dữ liệu mock không được coi là dữ liệu sản phẩm thật hoặc use case CRUD nghiệp vụ đã triển khai.

### UC-05: Xem danh sách hộ gia đình

- **Use Case ID:** UC-05
- **Use Case Name:** Xem danh sách hộ gia đình
- **Actor:** Người dùng đã đăng nhập; các vai trò hợp lệ hiện hành là `ADMIN`, `MANAGER`, `STAFF`
- **Description:** Truy xuất và hiển thị hộ gia đình cùng danh sách cư dân từ cơ sở dữ liệu.
- **Preconditions:** Phiên đăng nhập hợp lệ; người dùng truy cập `/dashboard/households`.
- **Trigger:** Người dùng mở trang “Hộ gia đình” hoặc truy cập route `/dashboard/households`.

**Main Success Flow**

1. Hệ thống xác thực phiên bằng `requireUserQuery`.
2. Hệ thống truy xuất toàn bộ bản ghi `households` và `residents`.
3. Hệ thống sắp xếp hộ gia đình theo số căn hộ tăng dần.
4. Hệ thống sắp xếp cư dân theo `birth_date` tăng dần rồi theo `id`.
5. Hệ thống ánh xạ `head_id` của hộ đến cư dân tương ứng để xác định chủ hộ.
6. Giao diện hiển thị mã hộ, số căn hộ, chủ hộ, số điện thoại, số cư dân và trạng thái.
7. Người dùng có thể nhấn một dòng để mở hoặc thu gọn chi tiết cư dân.
8. Người dùng có thể nhấn “Làm mới” để nạp lại danh sách.

**Alternative Flows**

- **A1 — Chưa có hộ gia đình:** Giao diện hiển thị “Chưa có hộ gia đình nào. Hãy chọn ‘Thêm hộ gia đình’ để tạo hộ đầu tiên.”
- **A2 — Không có cư dân trong hộ:** Giao diện hiển thị “Chưa có thông tin cư dân.”
- **A3 — Hộ chưa có chủ hộ:** Giao diện hiển thị “Chưa có chủ hộ”.

**Exception Flows**

- **E1 — Không có phiên hợp lệ:** Query danh sách trả về `{ ok: false, error: "Unauthenticated" }`.
- **E2 — Không thể truy xuất dữ liệu:** Giao diện hiển thị thông báo lỗi từ kết quả query nếu kết quả có thông báo; trang không có thông báo cơ sở dữ liệu chuyên biệt cho UC-05.
- **E3 — Lỗi làm mới:** Giao diện hiển thị “Lỗi làm mới danh sách.”

**Postconditions**

- Danh sách hộ gia đình và cư dân được hiển thị hoặc thông báo trạng thái danh sách được hiển thị.

**Business Rules / Validation Rules**

- Hộ gia đình được hiển thị theo số căn hộ tăng dần.
- Chủ hộ được xác định khi `households.head_id` bằng `residents.id` trong cùng hộ.
- `status = ACTIVE` hiển thị “Đang sử dụng”; `status = VACANT` hiển thị “Còn trống”.

### UC-06: Thêm hộ gia đình

- **Use Case ID:** UC-06
- **Use Case Name:** Thêm hộ gia đình
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`
- **Description:** Tạo một hộ gia đình mới cùng cư dân chủ hộ trong một transaction.
- **Preconditions:** Phiên hợp lệ; người dùng thuộc `ADMIN`, `MANAGER` hoặc `STAFF`; trang `/dashboard/households` đã tải.
- **Trigger:** Người dùng chọn “Thêm hộ gia đình” rồi gửi biểu mẫu.

**Main Success Flow**

1. Hệ thống mở biểu mẫu tạo hộ.
2. Người dùng nhập số căn hộ, họ tên chủ hộ, số điện thoại tùy chọn và ngày sinh chủ hộ.
3. Người dùng nhấn “Lưu hộ gia đình”.
4. Hệ thống loại bỏ khoảng trắng ở các trường chuỗi.
5. Hệ thống kiểm tra số căn hộ, tên chủ hộ, số điện thoại và ngày sinh.
6. Hệ thống chuyển số căn hộ sang số nguyên và kiểm tra chưa tồn tại trong bảng `households`.
7. Hệ thống tạo UUID cho hộ và cư dân.
8. Trong transaction, hệ thống tạo `households` với `status = ACTIVE` và tạo `residents` với quan hệ “Chủ hộ”.
9. Giao diện xóa biểu mẫu, đóng biểu mẫu và làm mới danh sách.
10. Giao diện hiển thị “Tạo hộ gia đình thành công!”.

**Alternative Flows**

- **A1 — Thiếu số căn hộ, tên chủ hộ hoặc ngày sinh:** “Vui lòng nhập số căn hộ, tên chủ hộ và ngày sinh hợp lệ.”
- **A2 — Số căn hộ trùng:** “Số căn hộ này đã tồn tại.”
- **A3 — Số điện thoại sai định dạng:** “Số điện thoại không hợp lệ.”
- **A4 — Ngày sinh không hợp lệ hoặc sau ngày hiện tại:** “Ngày sinh không hợp lệ.”
- **A5 — Người dùng hủy biểu mẫu:** Dữ liệu biểu mẫu không được lưu và danh sách không thay đổi.

**Exception Flows**

- **E1 — Phiên hết hạn:** “Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.”
- **E2 — Vai trò không được phép:** “Bạn không có quyền thêm hộ gia đình.”
- **E3 — Yêu cầu không cùng origin:** “Yêu cầu không hợp lệ.”
- **E4 — Lỗi cơ sở dữ liệu:** “Không thể thêm hộ gia đình. Vui lòng thử lại.”

**Postconditions**

- Một bản ghi `households` và một bản ghi `residents` được tạo cùng transaction.
- `households.head_id` trỏ đến UUID của cư dân chủ hộ mới.
- Danh sách hộ gia đình được nạp lại.

**Business Rules / Validation Rules**

- Số căn hộ bắt buộc, tối đa 50 ký tự, chỉ gồm chữ số và không được trùng.
- Giá trị số căn hộ là số nguyên. Hệ thống chưa kiểm tra giới hạn PostgreSQL `INTEGER` trước khi ghi; giá trị nằm ngoài giới hạn có thể bị cơ sở dữ liệu từ chối và trả về thông báo “Không thể thêm hộ gia đình. Vui lòng thử lại.”
- Tên chủ hộ bắt buộc, tối đa 255 ký tự.
- Số điện thoại tùy chọn, có độ dài 7-20 ký tự, chỉ gồm chữ số, dấu `+`, `(`, `)`, `-`, dấu chấm và khoảng trắng.
- Ngày sinh bắt buộc, hợp lệ theo `YYYY-MM-DD` và không sau thời điểm hiện tại.
- Hộ mới có `status = ACTIVE`.

### UC-07: Xem danh sách khoản phí

- **Use Case ID:** UC-07
- **Use Case Name:** Xem danh sách khoản phí
- **Actor:** Người dùng đã đăng nhập; các vai trò hợp lệ hiện hành là `ADMIN`, `MANAGER`, `STAFF`
- **Description:** Truy xuất khoản phí, tổng thanh toán và tình trạng thanh toán của từng khoản phí.
- **Preconditions:** Phiên đăng nhập hợp lệ; người dùng truy cập `/dashboard/fees`.
- **Trigger:** Người dùng mở trang “Khoản phí”.

**Main Success Flow**

1. Hệ thống xác thực phiên.
2. Hệ thống truy xuất `fees`, `households` và `payments`.
3. Hệ thống cộng `payments.amount` theo `fee_id`.
4. Hệ thống ánh xạ khoản phí đến số căn hộ.
5. Hệ thống tính trạng thái theo số tiền đã trả, số tiền phải đóng và hạn đóng.
6. Hệ thống sắp xếp theo hạn đóng giảm dần, số căn hộ tăng dần và tên khoản phí.
7. Giao diện hiển thị căn hộ, tên khoản phí, phải đóng, đã đóng, còn thiếu, hạn đóng và trạng thái.

**Alternative Flows**

- **A1 — Chưa có khoản phí:** “Chưa có khoản phí nào. Hãy chọn ‘Thêm khoản phí’ để ghi nhận khoản phí đầu tiên.”
- **A2 — Khoản phí chưa có thanh toán và chưa quá hạn:** Trạng thái “Chưa đóng”.
- **A3 — Khoản phí đã thanh toán đủ:** Trạng thái “Đã đóng”.

**Exception Flows**

- **E1 — Không có phiên hợp lệ:** Query trả về `{ ok: false, error: "Unauthenticated" }`.
- **E2 — Lỗi truy xuất:** “Không thể tải danh sách khoản phí. Vui lòng thử lại.”
- **E3 — Không thể làm mới danh sách:** “Lỗi làm mới danh sách khoản phí.”

**Postconditions**

- Danh sách khoản phí, số tiền đã trả, số tiền còn thiếu và trạng thái được hiển thị.

**Business Rules / Validation Rules**

- “Đã đóng” khi tổng thanh toán lớn hơn hoặc bằng `amount_due`.
- “Quá hạn” khi tổng thanh toán nhỏ hơn `amount_due` và `due_date` nhỏ hơn ngày hiện tại.
- “Đóng một phần” khi tổng thanh toán lớn hơn 0, nhỏ hơn `amount_due` và chưa quá hạn.
- “Chưa đóng” khi tổng thanh toán bằng 0 và chưa quá hạn.

### UC-08: Lọc khoản phí

- **Use Case ID:** UC-08
- **Use Case Name:** Lọc khoản phí
- **Actor:** Người dùng đã đăng nhập; các vai trò hợp lệ hiện hành là `ADMIN`, `MANAGER`, `STAFF`
- **Description:** Lọc danh sách khoản phí theo quý, năm và trạng thái thanh toán trên giao diện.
- **Preconditions:** Trang `/dashboard/fees` đã tải danh sách khoản phí.
- **Trigger:** Người dùng thay đổi một hoặc nhiều bộ lọc.

**Main Success Flow**

1. Người dùng chọn quý theo hạn đóng.
2. Người dùng chọn năm hoặc giữ tùy chọn “Tất cả các năm”.
3. Người dùng chọn trạng thái thanh toán hoặc giữ “Tất cả trạng thái”.
4. Hệ thống lọc danh sách hiện có tại máy khách.
5. Giao diện cập nhật số lượng hiển thị và bảng kết quả.
6. Người dùng có thể nhấn “Xóa bộ lọc” hoặc “Đặt lại bộ lọc”.

**Alternative Flows**

- **A1 — Không có bộ lọc nào đang hoạt động:** Hệ thống hiển thị toàn bộ khoản phí.
- **A2 — Không có khoản phí phù hợp:** “Không có khoản phí nào phù hợp với bộ lọc hiện tại.”
- **A3 — Năm đã chọn không còn trong dữ liệu:** Hệ thống tự đặt bộ lọc năm về “Tất cả các năm”.

**Exception Flows**

- Không có exception flow server riêng vì bộ lọc được thực hiện trên danh sách đã tải tại máy khách.

**Postconditions**

- Bảng khoản phí hiển thị các bản ghi phù hợp với bộ lọc.

**Business Rules / Validation Rules**

- Quý 1: tháng 1-3; Quý 2: tháng 4-6; Quý 3: tháng 7-9; Quý 4: tháng 10-12.
- Lọc “Đã đóng” chỉ lấy trạng thái `PAID`.
- Lọc “Chưa đóng đủ” lấy `UNPAID`, `PARTIAL` và `OVERDUE`.

### UC-09: Thêm khoản phí

- **Use Case ID:** UC-09
- **Use Case Name:** Thêm khoản phí
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`
- **Description:** Ghi nhận một khoản phí mới cho một hộ gia đình.
- **Preconditions:** Phiên hợp lệ; người dùng thuộc `ADMIN`, `MANAGER` hoặc `STAFF`; trang `/dashboard/fees` đã có danh sách hộ gia đình.
- **Trigger:** Người dùng chọn “Thêm khoản phí” rồi gửi biểu mẫu.

**Main Success Flow**

1. Hệ thống hiển thị biểu mẫu gồm hộ gia đình, tên khoản phí, số tiền phải đóng và hạn đóng.
2. Người dùng chọn hộ gia đình và nhập dữ liệu.
3. Người dùng nhấn “Lưu khoản phí”.
4. Hệ thống loại bỏ khoảng trắng ở các trường chuỗi.
5. Hệ thống kiểm tra UUID hộ gia đình, tên khoản phí, số tiền và hạn đóng.
6. Hệ thống kiểm tra hộ gia đình tồn tại.
7. Hệ thống tạo bản ghi `fees` mới bằng UUID.
8. Giao diện xóa biểu mẫu, đóng biểu mẫu và làm mới danh sách.
9. Giao diện hiển thị “Ghi nhận khoản phí thành công!”.

**Alternative Flows**

- **A1 — Chưa chọn hộ hoặc UUID không hợp lệ:** “Vui lòng chọn hộ gia đình hợp lệ.”
- **A2 — Tên khoản phí trống hoặc dài hơn 255 ký tự:** “Vui lòng nhập tên khoản phí hợp lệ (tối đa 255 ký tự).”
- **A3 — Số tiền không phải số nguyên không âm:** “Số tiền phải đóng phải là số nguyên không âm.”
- **A4 — Số tiền vượt giới hạn PostgreSQL:** “Số tiền phải đóng vượt quá giới hạn cho phép.”
- **A5 — Thiếu hạn đóng:** “Vui lòng chọn hạn đóng.”
- **A6 — Hạn đóng sai định dạng hoặc không hợp lệ:** “Hạn đóng không hợp lệ.”
- **A7 — Hộ gia đình không tồn tại:** “Hộ gia đình không tồn tại.”

**Exception Flows**

- **E1 — Phiên hết hạn:** “Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.”
- **E2 — Vai trò không được phép:** “Bạn không có quyền thêm khoản phí.”
- **E3 — Yêu cầu không cùng origin:** “Yêu cầu không hợp lệ.”
- **E4 — Lỗi cơ sở dữ liệu:** “Không thể thêm khoản phí. Vui lòng thử lại.”

**Postconditions**

- Một bản ghi `fees` mới được tạo.
- Danh sách khoản phí được nạp lại.

**Business Rules / Validation Rules**

- `household_id` bắt buộc và phải là UUID hợp lệ.
- Tên khoản phí bắt buộc, tối đa 255 ký tự.
- `amount_due` là số nguyên không âm.
- Giá trị `amount_due` không vượt quá `2,147,483,647`.
- `due_date` bắt buộc và phải là ngày hợp lệ theo `YYYY-MM-DD`; ứng dụng không bắt buộc hạn đóng phải ở tương lai.

### UC-10: Quản lý đợt đóng góp

- **Use Case ID:** UC-10
- **Use Case Name:** Quản lý đợt đóng góp
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`
- **Description:** Xem danh sách đợt đóng góp, tạo đợt mới hoặc xóa đợt chưa có khoản đóng góp được ghi nhận.
- **Preconditions:** Phiên đăng nhập hợp lệ; người dùng truy cập `/dashboard/donations`.
- **Trigger:** Người dùng mở danh sách đợt đóng góp hoặc chọn tạo/xóa một đợt.

**Main Success Flow**

1. Hệ thống xác thực phiên và hiển thị danh sách đợt đóng góp cùng số hộ, số giao dịch và tổng tiền đã góp.
2. Người dùng có thể tìm/lọc danh sách theo tên, trạng thái hoặc khoảng ngày.
3. Khi tạo, người dùng nhập tên, ngày bắt đầu và ngày kết thúc tùy chọn rồi gửi biểu mẫu.
4. Hệ thống kiểm tra dữ liệu, tạo đợt đóng góp và làm mới danh sách.
5. Khi xóa, người dùng chọn đợt chưa có khoản đóng góp và xác nhận; hệ thống xóa đợt rồi làm mới danh sách.

**Alternative Flows**

- **A1 — Chưa có đợt đóng góp:** Giao diện thông báo chưa có đợt và hướng dẫn tạo đợt đầu tiên.
- **A2 — Tên hoặc ngày không hợp lệ:** Hệ thống từ chối tạo đợt và hiển thị lỗi phù hợp.
- **A3 — Ngày kết thúc trước ngày bắt đầu:** Hệ thống từ chối tạo đợt.
- **A4 — Người dùng hủy thao tác:** Dữ liệu không được tạo hoặc xóa.
- **A5 — Đợt đã có khoản đóng góp:** Hệ thống không cho phép xóa đợt.

**Exception Flows**

- **E1 — Phiên hết hạn:** Hệ thống từ chối thao tác và yêu cầu đăng nhập lại.
- **E2 — Vai trò không được phép hoặc yêu cầu không cùng origin:** Hệ thống từ chối thao tác và hiển thị thông báo lỗi.
- **E3 — Lỗi cơ sở dữ liệu:** Hệ thống ghi log và hiển thị lỗi tạo/xóa đợt tương ứng.

**Postconditions**

- Danh sách đợt được hiển thị; nếu tạo thành công, đợt mới được lưu; nếu xóa thành công, đợt không còn trong danh sách.
- Đợt có khoản đóng góp liên quan vẫn được giữ nguyên.

**Business Rules / Validation Rules**

- Tên đợt bắt buộc, tối đa 255 ký tự.
- Ngày bắt đầu bắt buộc; ngày kết thúc là tùy chọn. Cả hai phải theo định dạng `YYYY-MM-DD` và là ngày hợp lệ; ngày kết thúc không được trước ngày bắt đầu.
- Chỉ `ADMIN`, `MANAGER` và `STAFF` được tạo hoặc xóa đợt.
- Chỉ xóa được đợt chưa có bản ghi đóng góp liên quan.
- Tìm kiếm tên là so khớp một phần, không phân biệt chữ hoa/thường và dấu tiếng Việt.
- “Sắp diễn ra” khi ngày bắt đầu sau ngày hiện tại; “Đã kết thúc” khi ngày kết thúc trước ngày hiện tại; các trường hợp còn lại là “Đang diễn ra”.
- Lọc theo khoảng ngày giữ các đợt có thời gian diễn ra giao với khoảng đã chọn.

## 5. Mô tả cơ sở dữ liệu

### 5.1 Tổng quan

Ứng dụng sử dụng PostgreSQL. Schema được định nghĩa tại `src/server/database/common/Schema.ts`. Tên bảng và cột snake_case được tạo từ tên object camelCase trong schema; ví dụ `passwordHash` thành `password_hash`.

### 5.2 Các bảng

#### 5.2.1 `users`

| Thuộc tính | Kiểu SQL | NULL | Ràng buộc |
|---|---|---|---|
| `id` | `UUID` | Không | PRIMARY KEY |
| `email` | `VARCHAR(255)` | Không | UNIQUE |
| `password_hash` | `VARCHAR(255)` | Không | Không |
| `name` | `VARCHAR(255)` | Không | Không |
| `role` | `VARCHAR(50)` | Không | Giá trị ứng dụng: `ADMIN`, `MANAGER`, `STAFF` |
| `created_at` | `TIMESTAMPTZ` | Không | Không |
| `updated_at` | `TIMESTAMPTZ` | Không | Không |
| `deleted_at` | `TIMESTAMPTZ` | Có | Dùng cho xóa mềm; `NULL` là tài khoản hoạt động |

#### 5.2.2 `sessions`

| Thuộc tính | Kiểu SQL | NULL | Ràng buộc |
|---|---|---|---|
| `id` | `UUID` | Không | PRIMARY KEY |
| `user_id` | `UUID` | Không | FOREIGN KEY tham chiếu `users(id)` |
| `token` | `VARCHAR(255)` | Không | Không |
| `created_at` | `TIMESTAMPTZ` | Không | Không |
| `expires_at` | `TIMESTAMPTZ` | Không | Không |

Giá trị `token` lưu trong cơ sở dữ liệu là chuỗi đã băm SHA-256, không phải token thô.

#### 5.2.3 `households`

| Thuộc tính | Kiểu SQL | NULL | Ràng buộc |
|---|---|---|---|
| `id` | `UUID` | Không | PRIMARY KEY |
| `head_id` | `UUID` | Có | Liên kết logic đến `residents(id)`; không có SQL FOREIGN KEY |
| `number` | `INTEGER` | Không | Không có UNIQUE constraint trong SQL; tính duy nhất được kiểm tra bởi service trước khi tạo |
| `status` | `VARCHAR(50)` | Không | Giá trị ứng dụng: `ACTIVE`, `VACANT` |

#### 5.2.4 `residents`

| Thuộc tính | Kiểu SQL | NULL | Ràng buộc |
|---|---|---|---|
| `id` | `UUID` | Không | PRIMARY KEY |
| `household_id` | `UUID` | Không | FOREIGN KEY tham chiếu `households(id)` |
| `name` | `VARCHAR(255)` | Không | Không |
| `phone_number` | `VARCHAR(20)` | Có | Không |
| `birth_date` | `DATE` | Không | Không |
| `relationship` | `VARCHAR(50)` | Không | Không |

#### 5.2.5 `fees`

| Thuộc tính | Kiểu SQL | NULL | Ràng buộc |
|---|---|---|---|
| `id` | `UUID` | Không | PRIMARY KEY |
| `household_id` | `UUID` | Không | FOREIGN KEY tham chiếu `households(id)` |
| `fee_name` | `VARCHAR(255)` | Không | Không |
| `amount_due` | `INTEGER` | Không | `CHECK (amount_due >= 0)` |
| `due_date` | `DATE` | Không | Không |

#### 5.2.6 `payments`

| Thuộc tính | Kiểu SQL | NULL | Ràng buộc |
|---|---|---|---|
| `id` | `UUID` | Không | PRIMARY KEY |
| `fee_id` | `UUID` | Không | FOREIGN KEY tham chiếu `fees(id)` |
| `amount` | `INTEGER` | Không | `CHECK (amount > 0)` |
| `payment_date` | `TIMESTAMPTZ` | Không | Không |
| `recorded_by` | `UUID` | Không | FOREIGN KEY tham chiếu `users(id)` |

#### 5.2.7 `donations`

| Thuộc tính | Kiểu SQL | NULL | Ràng buộc |
|---|---|---|---|
| `id` | `UUID` | Không | PRIMARY KEY |
| `name` | `VARCHAR(255)` | Không | Không |
| `start_date` | `DATE` | Không | Không |
| `end_date` | `DATE` | Có | Không |

#### 5.2.8 `contributions`

| Thuộc tính | Kiểu SQL | NULL | Ràng buộc |
|---|---|---|---|
| `id` | `UUID` | Không | PRIMARY KEY |
| `donation_id` | `UUID` | Không | FOREIGN KEY tham chiếu `donations(id)` |
| `household_id` | `UUID` | Không | FOREIGN KEY tham chiếu `households(id)` |
| `amount` | `INTEGER` | Không | `CHECK (amount > 0)` |
| `contribution_date` | `TIMESTAMPTZ` | Không | Không |
| `recorded_by` | `UUID` | Không | FOREIGN KEY tham chiếu `users(id)` |

### 5.3 Quan hệ và cardinality

| Quan hệ | Cardinality | Ràng buộc |
|---|---|---|
| `users` — `sessions` | 1-n | SQL FOREIGN KEY `sessions.user_id -> users.id` |
| `households` — `residents` | 1-n | SQL FOREIGN KEY `residents.household_id -> households.id` |
| `households` — `fees` | 1-n | SQL FOREIGN KEY `fees.household_id -> households.id` |
| `fees` — `payments` | 1-n | SQL FOREIGN KEY `payments.fee_id -> fees.id` |
| `users` — `payments` | 1-n | SQL FOREIGN KEY `payments.recorded_by -> users.id` |
| `donations` — `contributions` | 1-n | SQL FOREIGN KEY `contributions.donation_id -> donations.id` |
| `households` — `contributions` | 1-n | SQL FOREIGN KEY `contributions.household_id -> households.id` |
| `users` — `contributions` | 1-n | SQL FOREIGN KEY `contributions.recorded_by -> users.id` |
| `households` — `residents` qua `head_id` | 0-1 đến 1 | Liên kết logic; không có SQL FOREIGN KEY |

`households.head_id` có thể `NULL` và được xác định theo ứng dụng; schema PostgreSQL không khai báo FOREIGN KEY cho cột này.

## 6. Chức năng chưa triển khai và cần xác nhận

### 6.1 Chức năng xác nhận không hiện diện

- `/register` chỉ là placeholder; không có use case đăng ký tài khoản thực tế.
- Dashboard sử dụng dữ liệu mock cho danh sách hộ gia đình, khoản phí chưa thanh toán, đợt đóng góp và báo cáo/thống kê.
- Không có giao diện thêm, sửa hoặc xóa thanh toán.
- Không có use case sửa hoặc xóa hộ gia đình/cư dân.
- Không có use case sửa hoặc xóa khoản phí.
- Không có use case sửa hoặc xóa đóng góp.
- UC-10 chỉ cho phép xóa đợt đóng góp khi chưa có khoản đóng góp liên quan.

### 6.2 Danh mục cần xác nhận thủ công

- Xác nhận tài liệu SRS V1 hoặc use case V1 có được lưu ngoài repository hay trong hệ thống chia sẻ khác không.
- Xác nhận bằng trình duyệt thực tế toàn bộ thông báo, navigation và trạng thái tải trong môi trường đã chạy.
- Xác nhận mục tiêu kinh doanh và phạm vi đầy đủ của dự án nếu có tài liệu ngoài repository.
