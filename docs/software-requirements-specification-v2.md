# Đặc tả Yêu cầu Phần mềm (SRS) - Phiên bản 2

## 1. Thông tin tài liệu

| Hạng mục | Thông tin |
|---|---|
| Tên dự án | Bluemoon Management |
| Tài liệu | Software Requirements Specification (SRS) |
| Phiên bản | 2 |
| Ngôn ngữ tài liệu | Tiếng Việt |
| Trạng thái | Cấu trúc use case theo Bảng 4.24; ghi rõ phạm vi yêu cầu và tình trạng triển khai trong snapshot mã nguồn đã kiểm tra |

**Lịch sử phiên bản**

| Phiên bản | Mục đích |
|---|---|
| 2 | Đồng bộ danh sách, phân quyền, ánh xạ User Story và độ phức tạp với Bảng 4.24; cập nhật đặc tả theo báo cáo và mã nguồn hiện hành |

Bảng 4.24 – “Danh sách use case” trong báo cáo dự án là căn cứ có thẩm quyền cho ID, tên, actor, ánh xạ User Story, mô tả và độ phức tạp. Các ghi chú triển khai trong SRS này được đối chiếu riêng với source snapshot hiện có; khác biệt giữa yêu cầu trong báo cáo và snapshot không được coi là thay đổi yêu cầu.

## 2. Giới thiệu và phạm vi

### 2.1 Mục đích

Tài liệu xác định phạm vi nghiệp vụ, actor, luồng chính, luồng thay thế, quy tắc dữ liệu và quan hệ dữ liệu của Bluemoon Management. Phạm vi use case theo báo cáo; ghi chú “triển khai” chỉ phản ánh những gì tìm thấy trong source snapshot đã kiểm tra và không thay thế yêu cầu dự án.

### 2.2 Phạm vi hệ thống

Hệ thống quản lý tài khoản nhân sự, hộ gia đình và cư dân, khoản phí và thanh toán, đợt đóng góp và đóng góp tự nguyện; cung cấp dashboard và báo cáo tài chính tổng quát. Phạm vi chức năng được tổ chức thành đúng chín use case, UC-001 đến UC-009, như liệt kê tại mục 3.2.

Trong source snapshot được kiểm tra, đã thấy chức năng đăng nhập/đăng xuất/đổi mật khẩu, hộ gia đình (liệt kê, tạo), quản lý cư dân, khoản phí (liệt kê, lọc, tạo), ghi nhận thanh toán/QR/lịch sử, quản lý đợt đóng góp, ghi nhận đóng góp/QR/theo dõi tham gia và dashboard/báo cáo. Chưa tìm thấy chức năng quản lý tài khoản nhân sự hoặc xóa hộ gia đình. `/register` chỉ là placeholder, không phải đăng ký tài khoản hoạt động.

### 2.3 Các actor và quyền

| Actor | Quyền theo Bảng 4.24 |
|---|---|
| Người dùng chưa đăng nhập | Đăng nhập (UC-001) |
| `ADMIN` | UC-001 đến UC-009; riêng quản lý tài khoản nhân sự (UC-002) chỉ dành cho `ADMIN` |
| `MANAGER` | UC-001 và UC-003 đến UC-009; không có quyền UC-002 theo bảng |
| `STAFF` | UC-001 và UC-003 đến UC-009; không có quyền UC-002 theo bảng |

Đối với các use case yêu cầu phiên hợp lệ, tài khoản phải đăng nhập. Quyền trong bảng là phân công yêu cầu theo báo cáo; service của một số truy vấn trong source chỉ xác thực phiên mà không kiểm tra riêng role. Tình trạng đó được nêu tại mục 6, không làm thay đổi phân quyền yêu cầu.

## 3. Phân rã use case

### 3.1 Sơ đồ use case

```mermaid
flowchart LR
    unauthenticated["Người dùng chưa đăng nhập"]
    admin["ADMIN"]
    manager["MANAGER"]
    staff["STAFF"]

    uc001["UC-001 Đăng nhập, Đổi mật khẩu, Đăng xuất"]
    uc002["UC-002 Quản lý tài khoản nhân sự"]
    uc003["UC-003 Quản lý hộ gia đình"]
    uc004["UC-004 Quản lý cư dân trong hộ"]
    uc005["UC-005 Quản lý khoản phí"]
    uc006["UC-006 Ghi nhận thanh toán khoản phí"]
    uc007["UC-007 Quản lý đợt đóng góp"]
    uc008["UC-008 Ghi nhận đóng góp tự nguyện"]
    uc009["UC-009 Xem Dashboard & Báo cáo tổng quát"]

    unauthenticated --> uc001
    admin --> uc001
    manager --> uc001
    staff --> uc001
    admin --> uc002
    admin --> uc003
    admin --> uc004
    admin --> uc005
    admin --> uc006
    admin --> uc007
    admin --> uc008
    admin --> uc009
    manager --> uc003
    manager --> uc004
    manager --> uc005
    manager --> uc006
    manager --> uc007
    manager --> uc008
    manager --> uc009
    staff --> uc003
    staff --> uc004
    staff --> uc005
    staff --> uc006
    staff --> uc007
    staff --> uc008
    staff --> uc009
```

### 3.2 Danh sách use case

| ID | Tên use case | Actor theo Bảng 4.24 | User Story theo Bảng 4.24 | Độ phức tạp | Tóm tắt theo Bảng 4.24 | Tình trạng trong source snapshot |
|---|---|---|---|---|---|---|
| UC-001 | Đăng nhập, Đổi mật khẩu, Đăng xuất | `ADMIN`, `MANAGER`, `STAFF` | US01–US03 | Trung bình | Xác thực phiên HttpOnly; xoay phiên khi đổi mật khẩu | Đã triển khai |
| UC-002 | Quản lý tài khoản nhân sự | `ADMIN` | Mở rộng v2.0 | Trung bình | Liệt kê, tạo với mật khẩu tạm thời, đổi vai trò, xóa mềm | Chưa tìm thấy trong source snapshot |
| UC-003 | Quản lý hộ gia đình | `ADMIN`, `MANAGER`, `STAFF` | US04–US07 | Cao | Liệt kê, tạo hộ cùng chủ hộ, xóa hộ | Liệt kê/tạo đã có; chưa tìm thấy xóa hộ |
| UC-004 | Quản lý cư dân trong hộ | `ADMIN`, `MANAGER`, `STAFF` | US04–US06, v2.0 | Cao | Thêm/sửa/xóa cư dân không phải chủ hộ; tự gán chủ hộ khi hộ chưa có | Đã triển khai; không cho xóa chủ hộ hiện tại |
| UC-005 | Quản lý khoản phí | `ADMIN`, `MANAGER`, `STAFF` | US08, US09, US11 | Trung bình | Tạo phí, lọc theo quý/năm/trạng thái, tính khoản còn phải thu | Liệt kê/tạo/lọc đã triển khai |
| UC-006 | Ghi nhận thanh toán khoản phí | `ADMIN`, `MANAGER`, `STAFF` | US10, US12 | Cao | VietQR, ghi nhận thanh toán, cập nhật trạng thái và lịch sử | UI QR/ghi nhận/lịch sử đã có; kiểm tra giới hạn số tiền hiện ở client |
| UC-007 | Quản lý đợt đóng góp | `ADMIN`, `MANAGER`, `STAFF` | US13, US14 | Trung bình | Tạo, tìm kiếm/lọc, chỉ xóa đợt chưa có giao dịch | Đã triển khai |
| UC-008 | Ghi nhận đóng góp tự nguyện | `ADMIN`, `MANAGER`, `STAFF` | US15, US16 | Trung bình | VietQR tự nguyện, ghi nhận đóng góp, theo dõi hộ tham gia | Đã triển khai |
| UC-009 | Xem Dashboard & Báo cáo tổng quát | `ADMIN`, `MANAGER`, `STAFF` | US17–US20 | Cao | Chỉ số hộ/cư dân/phí/đóng góp và biểu đồ sáu tháng | Dashboard summary và trang báo cáo đã có trong source |

## 4. Đặc tả use case

### UC-001: Đăng nhập, Đổi mật khẩu, Đăng xuất

- **Use Case ID:** UC-001
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`; người dùng chưa đăng nhập thực hiện bước đăng nhập.
- **User Story / Độ phức tạp:** US01–US03 / Trung bình.
- **Mô tả:** Xác thực bằng email và mật khẩu, kết thúc phiên hoặc đổi mật khẩu; khi đổi mật khẩu, phiên được xoay.
- **Tiền điều kiện:** Đăng nhập cần tài khoản đang hoạt động; đổi mật khẩu cần phiên hợp lệ; đăng xuất bắt đầu từ giao diện đã đăng nhập.
- **Hậu điều kiện:** Đăng nhập tạo phiên; đăng xuất thu hồi phiên hiện tại; đổi mật khẩu cập nhật hash, thu hồi các phiên cũ và tạo phiên mới.

**Luồng chính**

1. Với đăng nhập, người dùng nhập email và mật khẩu; hệ thống chuẩn hóa email bằng `trim().toLowerCase()`, kiểm tra định dạng và xác thực mật khẩu bằng bcrypt.
2. Hệ thống tạo token phiên ngẫu nhiên 64 ký tự hex, chỉ lưu SHA-256 hash trong `sessions`; phiên hết hạn sau 24 giờ.
3. Cookie `bluemoon_session` có `HttpOnly`, `Path=/`, `SameSite=Lax`, `Max-Age=86400`; thêm `Secure` trong production. Người dùng được chuyển đến `/dashboard`.
4. Với đổi mật khẩu, người dùng cung cấp mật khẩu hiện tại, mật khẩu mới và xác nhận; hệ thống xác thực mật khẩu hiện tại, cập nhật hash và `updated_at` trong transaction, xóa toàn bộ session cũ và cấp session mới.
5. Với đăng xuất, hệ thống tìm session bằng token đã băm, xóa bản ghi nếu có, hết hạn cookie và điều hướng đến `/login`.

**Luồng thay thế và lỗi**

- Email/mật khẩu thiếu, email sai định dạng, sai thông tin đăng nhập hoặc tài khoản xóa mềm: từ chối; thông tin đăng nhập không hợp lệ trả thông báo chung “Email hoặc mật khẩu không chính xác.”
- Mật khẩu mới phải khớp xác nhận, khác mật khẩu hiện tại và đáp ứng chính sách; lỗi được hiển thị theo trường hợp.
- Không có cookie hoặc session đã hết hạn khi đăng xuất: vẫn xóa cookie phía trình duyệt và điều hướng về `/login`.
- Yêu cầu đổi mật khẩu/đăng nhập không hợp lệ hoặc lỗi server: không xác nhận thành công; hiển thị lỗi phù hợp.

**Quy tắc và chi tiết triển khai đã xác nhận**

- Mật khẩu mới tối thiểu 8 ký tự, tối đa 72 byte UTF-8, có ít nhất một chữ cái và một chữ số; băm bằng bcrypt.
- Token thô chỉ nằm trong cookie; cơ sở dữ liệu lưu token SHA-256.
- Snapshot có triển khai ba thao tác; route `/register` không cung cấp đăng ký người dùng.

### UC-002: Quản lý tài khoản nhân sự

- **Use Case ID:** UC-002
- **Actor:** `ADMIN`.
- **User Story / Độ phức tạp:** Mở rộng v2.0 / Trung bình.
- **Mô tả:** Liệt kê tài khoản nhân sự, tạo tài khoản với mật khẩu tạm thời, đổi vai trò và xóa mềm tài khoản.
- **Tiền điều kiện:** `ADMIN` đã đăng nhập và có quyền quản trị tài khoản.
- **Luồng chính:** `ADMIN` mở danh sách; có thể tạo tài khoản bằng thông tin nhân sự và mật khẩu tạm thời, cập nhật vai trò hoặc xóa mềm tài khoản; hệ thống lưu thay đổi và cập nhật danh sách.
- **Luồng thay thế:** Nếu thông tin tài khoản không hợp lệ hoặc tài khoản không tồn tại, hệ thống từ chối thay đổi và thông báo lỗi.
- **Hậu điều kiện:** Tài khoản mới được tạo, vai trò được cập nhật, hoặc tài khoản bị đánh dấu xóa mềm; tài khoản xóa mềm không được đăng nhập.
- **Quy tắc:** Chỉ `ADMIN` được thực hiện use case này theo báo cáo. Không suy diễn thêm quy tắc định dạng, vòng đời mật khẩu tạm thời hay chống tự xóa vì báo cáo và source snapshot không xác định các chi tiết này.
- **Tình trạng triển khai:** Chưa tìm thấy route/service quản lý tài khoản trong source snapshot. `users.deleted_at` tồn tại và được auth dùng để loại tài khoản xóa mềm khỏi đăng nhập, nhưng điều đó không chứng minh đã có giao diện quản trị.

### UC-003: Quản lý hộ gia đình

- **Use Case ID:** UC-003
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`.
- **User Story / Độ phức tạp:** US04–US07 / Cao.
- **Mô tả:** Liệt kê hộ gia đình, tạo hộ cùng chủ hộ và xóa hộ theo quy trình nghiệp vụ.
- **Tiền điều kiện:** Phiên hợp lệ; thao tác tạo/xóa cần actor có quyền.
- **Luồng chính:** Hệ thống liệt kê hộ theo số căn hộ tăng dần, kèm chủ hộ/cư dân; khi tạo, người dùng nhập số căn hộ, thông tin chủ hộ, hệ thống tạo hộ và cư dân chủ hộ trong transaction; khi xóa, người dùng chọn hộ và xác nhận, hệ thống xóa hộ cùng dữ liệu liên quan theo quy tắc xóa của dự án.
- **Luồng thay thế:** Số căn hộ đã tồn tại, dữ liệu chủ hộ không hợp lệ hoặc hộ không tồn tại thì không thực hiện thay đổi. Người dùng hủy thao tác thì dữ liệu không đổi.
- **Hậu điều kiện:** Danh sách được cập nhật; khi tạo thành công, `households.head_id` trỏ đến cư dân chủ hộ mới.
- **Quy tắc/validation triển khai:** Số căn hộ bắt buộc, chuỗi số nguyên dương, tối đa 50 ký tự và phải duy nhất theo kiểm tra service; tên chủ hộ bắt buộc tối đa 255 ký tự; điện thoại tùy chọn theo kiểm tra số điện thoại; ngày sinh hợp lệ, không ở tương lai. Hộ mới có trạng thái `ACTIVE`.
- **Tình trạng triển khai:** Liệt kê và tạo hộ cùng chủ hộ đã có. Không tìm thấy thao tác xóa hộ; schema hiện có các FK resident/fee/contribution tới hộ nhưng chưa xác nhận cơ chế cascade cho thao tác xóa. Yêu cầu xóa theo báo cáo vì vậy chưa được thực hiện/đối chiếu trong snapshot.

### UC-004: Quản lý cư dân trong hộ

- **Use Case ID:** UC-004
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`.
- **User Story / Độ phức tạp:** US04–US06, v2.0 / Cao.
- **Mô tả:** Thêm, chỉnh sửa và xóa cư dân không phải chủ hộ; tự gán cư dân đầu tiên làm chủ hộ nếu hộ chưa có chủ hộ.
- **Tiền điều kiện:** Phiên hợp lệ; hộ gia đình tồn tại.
- **Luồng chính:** Người dùng chọn hộ, xem danh sách cư dân, thêm hoặc sửa họ tên/điện thoại/ngày sinh/quan hệ; có thể yêu cầu xóa cư dân không phải chủ hộ. Nếu chưa có chủ hộ, cư dân được thêm đầu tiên trở thành chủ hộ và hộ được chuyển sang `ACTIVE`.
- **Luồng thay thế/lỗi:** Hộ hoặc cư dân không tồn tại, dữ liệu không hợp lệ, phiên hết hạn, role không được phép hoặc request không cùng origin thì từ chối thao tác và hiển thị lỗi.
- **Hậu điều kiện:** Thay đổi được lưu; quan hệ chủ hộ của hộ được giữ nhất quán.
- **Quy tắc/validation triển khai:** Tên bắt buộc tối đa 255 ký tự; điện thoại tùy chọn; ngày sinh hợp lệ và không ở tương lai; quan hệ bắt buộc cho cư dân không phải chủ hộ. Không cho xóa chủ hộ hiện tại. Service khóa hàng hộ trong transaction khi thêm/sửa/xóa để tránh cập nhật đồng thời không nhất quán.
- **Tình trạng triển khai:** Đã có service và trang chi tiết hộ hỗ trợ thêm/sửa/xóa cư dân.

### UC-005: Quản lý khoản phí

- **Use Case ID:** UC-005
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`.
- **User Story / Độ phức tạp:** US08, US09, US11 / Trung bình.
- **Mô tả:** Tạo và liệt kê khoản phí, lọc theo quý/năm/trạng thái, tính số tiền còn phải thu.
- **Tiền điều kiện:** Phiên hợp lệ; tạo phí cần actor có quyền và hộ được chọn tồn tại.
- **Luồng chính:** Hệ thống tải danh sách phí, hộ và thanh toán, cộng tiền đã thanh toán theo phí, tính số còn thiếu/trạng thái; người dùng lọc theo quý, năm và trạng thái. Khi tạo phí, nhập hộ, tên, số tiền và hạn đóng; hệ thống xác thực rồi lưu.
- **Luồng thay thế:** Không có bản ghi thì hiển thị trạng thái rỗng; không có kết quả lọc thì thông báo; dữ liệu phí không hợp lệ hoặc hộ không tồn tại thì từ chối tạo.
- **Hậu điều kiện:** Danh sách và số dư hiển thị theo dữ liệu hiện có; khoản phí hợp lệ được tạo.
- **Quy tắc/validation triển khai:** Tên bắt buộc, tối đa 255 ký tự; số tiền là số nguyên không âm, không quá `2,147,483,647`; hạn đóng bắt buộc theo `YYYY-MM-DD`, không bắt buộc ở tương lai. “Đã đóng” nếu tổng trả >= phải thu; “Quá hạn” nếu còn thiếu và hạn trước ngày hiện tại; “Đóng một phần” nếu đã trả > 0 nhưng còn thiếu và chưa quá hạn; còn lại “Chưa đóng”. Bộ lọc quý dựa vào tháng của hạn đóng, status “Đã đóng” chỉ gồm `PAID`, “Chưa đóng đủ” gồm `UNPAID`, `PARTIAL`, `OVERDUE`.
- **Tình trạng triển khai:** Liệt kê, tính trạng thái, lọc phía client và tạo khoản phí đã có. Snapshot không có sửa/xóa phí.

### UC-006: Ghi nhận thanh toán khoản phí

- **Use Case ID:** UC-006
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`.
- **User Story / Độ phức tạp:** US10, US12 / Cao.
- **Mô tả:** Hỗ trợ thanh toán qua VietQR, ghi nhận khoản thanh toán, cập nhật trạng thái phí và xem lịch sử.
- **Tiền điều kiện:** Phiên hợp lệ; khoản phí tồn tại và còn số dư phải thu.
- **Luồng chính:** Hệ thống hiển thị số phải thu, đã trả, còn thiếu và mã VietQR. Sau khi nhận tiền, nhân viên nhập số tiền và ngày thanh toán; hệ thống lưu payment gắn với phí và người ghi nhận, cập nhật tổng thanh toán/trạng thái và hiển thị lịch sử.
- **Luồng thay thế/lỗi:** Số tiền không hợp lệ hoặc vượt số còn thiếu thì không được chấp nhận theo giao diện; không có lịch sử thì hiển thị trạng thái rỗng. Lỗi tải/lưu hiển thị thông báo và không báo thành công.
- **Hậu điều kiện:** Bản ghi thanh toán được lưu; trạng thái hiển thị của khoản phí được tính lại từ tổng các payment.
- **Quy tắc và khác biệt triển khai:** Báo cáo mô tả VietQR và ghi nhận thủ công; không có webhook ngân hàng xác nhận tự động. UI hiện yêu cầu `0 < amount <= remaining`, ngày thanh toán không sau ngày hiện tại. Bảng `payments` lưu `fee_id`, `amount`, `payment_date`, `recorded_by`. Trong snapshot, kiểm tra giới hạn `amount <= remaining` và ngày tương lai nằm ở client; `createFeePayment` server service không lặp lại các kiểm tra này và không xác thực same-origin/role riêng. Ghi rõ đây là giới hạn triển khai, không phải quy tắc nới lỏng của yêu cầu.

### UC-007: Quản lý đợt đóng góp

- **Use Case ID:** UC-007
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`.
- **User Story / Độ phức tạp:** US13, US14 / Trung bình.
- **Mô tả:** Tạo, tìm kiếm/lọc, xem và xóa đợt đóng góp; chỉ xóa đợt chưa có giao dịch đóng góp.
- **Tiền điều kiện:** Phiên hợp lệ; tạo/xóa yêu cầu quyền phù hợp.
- **Luồng chính:** Người dùng xem danh sách, tìm theo tên/lọc theo trạng thái hoặc thời gian; tạo đợt với tên, ngày bắt đầu và ngày kết thúc tùy chọn; hoặc chọn xóa đợt chưa có giao dịch và xác nhận.
- **Luồng thay thế/lỗi:** Tên/ngày không hợp lệ, ngày kết thúc trước ngày bắt đầu, đợt không tồn tại hoặc đợt đã có giao dịch thì từ chối; hủy thao tác không đổi dữ liệu.
- **Hậu điều kiện:** Đợt mới được lưu hoặc đợt chưa có giao dịch bị xóa; đợt đã có giao dịch được giữ nguyên.
- **Quy tắc/validation triển khai:** Tên bắt buộc tối đa 255 ký tự; ngày bắt đầu bắt buộc, ngày kết thúc tùy chọn; ngày hợp lệ theo `YYYY-MM-DD`, kết thúc không trước bắt đầu. Tìm kiếm tên một phần, không phân biệt hoa/thường và dấu; lọc thời gian giữ đợt giao với khoảng ngày đã chọn. “Sắp diễn ra” khi bắt đầu sau hôm nay, “Đã kết thúc” khi kết thúc trước hôm nay, các trường hợp khác “Đang diễn ra”.
- **Tình trạng triển khai:** Service kiểm tra role và không xóa campaign có contribution liên quan; danh sách/các bộ lọc có trong giao diện.

### UC-008: Ghi nhận đóng góp tự nguyện

- **Use Case ID:** UC-008
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`.
- **User Story / Độ phức tạp:** US15, US16 / Trung bình.
- **Mô tả:** Tạo mã VietQR cho khoản đóng góp tự nguyện, ghi nhận giao dịch theo đợt và hộ, theo dõi lịch sử cùng tình trạng tham gia của từng hộ.
- **Tiền điều kiện:** Phiên hợp lệ; đợt và hộ tồn tại.
- **Luồng chính:** Người dùng chọn đợt, hộ, số tiền và ngày; hệ thống hiển thị QR/thông tin chuyển khoản, sau khi nhận tiền người dùng ghi nhận giao dịch. Hệ thống lưu người ghi nhận, cập nhật lịch sử và tổng số hộ tham gia/số giao dịch/tổng tiền.
- **Luồng thay thế/lỗi:** Ngày hoặc số tiền không hợp lệ, đợt/hộ không tồn tại thì từ chối ghi nhận. Ngày nằm ngoài thời gian đợt được cảnh báo nhưng giao diện hiện cho phép ghi nhận để nhập bù.
- **Hậu điều kiện:** Contribution liên kết với donation campaign và household; lịch sử và bảng tham gia phản ánh bản ghi đó.
- **Quy tắc/validation triển khai:** Đóng góp tự nguyện, không có số tiền bắt buộc cố định; số tiền phải là số nguyên dương và không vượt giới hạn PostgreSQL `INTEGER`; ngày phải hợp lệ. `recorded_by` được lấy từ người dùng của session. VietQR được hiển thị để chuyển khoản, không có xác nhận ngân hàng tự động.
- **Tình trạng triển khai:** Ghi nhận, liệt kê lịch sử, lọc theo hộ, thống kê tham gia và QR có trong snapshot.

### UC-009: Xem Dashboard & Báo cáo tổng quát

- **Use Case ID:** UC-009
- **Actor:** `ADMIN`, `MANAGER`, `STAFF`.
- **User Story / Độ phức tạp:** US17–US20 / Cao.
- **Mô tả:** Hiển thị dashboard và báo cáo các chỉ số hộ/cư dân, thu phí, đóng góp cùng hoạt động tài chính sáu tháng gần nhất.
- **Tiền điều kiện:** Phiên đăng nhập hợp lệ.
- **Luồng chính:** Người dùng mở dashboard hoặc báo cáo; hệ thống tổng hợp dữ liệu hộ, cư dân, phí/thanh toán, đợt/đóng góp; hiển thị thống kê và dữ liệu tài chính theo tháng. Dashboard cũng hiển thị phí còn nợ và đợt đang mở.
- **Luồng thay thế/lỗi:** Không có dữ liệu thì chỉ số/tập kết quả rỗng được hiển thị theo trang; nếu truy vấn thất bại, giao diện hiển thị lỗi tải dữ liệu.
- **Hậu điều kiện:** Người dùng xem được các tổng hợp từ dữ liệu nghiệp vụ, không làm thay đổi dữ liệu.
- **Quy tắc và tình trạng triển khai:** Service báo cáo tính tổng hộ đang ở/trống, cư dân, trạng thái và số tiền phí, tỷ lệ thu, số chiến dịch/giao dịch/hộ đóng góp và tổng tiền; chuỗi tài chính có sáu tháng gồm tháng hiện tại. Dashboard summary lấy tối đa 10 phí chưa thanh toán, đợt đang mở và thống kê thu phí tháng hiện tại. Source snapshot có dashboard summary và route báo cáo; không còn căn cứ để mô tả toàn bộ dashboard là mock. Không xác nhận được từ mã nguồn rằng loại biểu đồ/định dạng trực quan khớp hoàn toàn mô tả trong báo cáo.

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

Các quan hệ trên hỗ trợ UC-003 đến UC-009: hộ liên kết với cư dân, phí và đóng góp; phí liên kết với lịch sử thanh toán; đợt đóng góp liên kết với giao dịch; người dùng được lưu là người ghi nhận giao dịch. Yêu cầu xóa hộ ở UC-003 cần xử lý dữ liệu liên quan, nhưng snapshot schema không thể hiện chính sách xóa cascade; phải xác nhận/triển khai quy tắc này trước khi bật thao tác xóa.

## 6. Chức năng chưa triển khai và cần xác nhận

### 6.1 Khác biệt giữa yêu cầu và source snapshot

- **UC-002:** Báo cáo yêu cầu quản trị tài khoản nhân sự; source snapshot chưa có route/service quản lý tài khoản. Có bảng `users`, cột `deleted_at` và auth từ chối tài khoản đã xóa mềm, nhưng chưa có luồng tạo bằng mật khẩu tạm thời hoặc đổi role.
- **UC-003:** Source có liệt kê/tạo hộ nhưng chưa có xóa hộ. Các quan hệ dữ liệu liên quan tồn tại; chính sách cascade khi xóa chưa được xác nhận trong schema.
- **UC-006:** Giao diện có QR, biểu mẫu ghi nhận và lịch sử. Giới hạn số tiền theo số dư và ngày thanh toán không ở tương lai hiện chỉ được kiểm tra trên client; service ghi payment chưa kiểm tra lại các điều kiện này ở server.
- **UC-009:** Source có dashboard summary lấy dữ liệu nghiệp vụ và route báo cáo; vì vậy mô tả cũ về dashboard hoàn toàn dùng mock không còn chính xác. Chưa xác nhận được định dạng biểu đồ cuối cùng so với báo cáo.
- `/register` chỉ là placeholder, không phải use case đăng ký tài khoản.
- Không tìm thấy chức năng sửa/xóa phí hoặc sửa/xóa giao dịch thanh toán/đóng góp trong các route/service đã kiểm tra. UC-007 chỉ xóa được đợt chưa có giao dịch liên quan.

### 6.2 Điểm cần xác nhận

- Báo cáo xác định UC-002 ở mức “Mở rộng v2.0” nhưng không đủ chi tiết để đặc tả định dạng tài khoản, chính sách cấp/đổi mật khẩu tạm thời, hoặc các giới hạn khi đổi vai trò/xóa mềm; không tự đặt thêm quy tắc.
- Báo cáo yêu cầu xóa hộ, trong khi source snapshot không có thao tác này và schema hiện tại chưa xác định rõ cách xử lý các bản ghi cư dân/phí/đóng góp liên quan. Cần xác nhận chính sách dữ liệu trước khi triển khai.
- Cần bảo đảm kiểm tra thanh toán UC-006 được thực thi phía server trước khi coi giới hạn số tiền và ngày là được bảo vệ ngoài giao diện.
- `/register` vẫn là placeholder; đăng ký tài khoản không thuộc chín use case theo Bảng 4.24.
