import type { Translation } from "./locale"

export type Story = {
  id: number
  slug: string
  title: Translation
  goal: Translation
  steps: Translation[]
  screens: number[]
  cover: number
}

export const stories: Story[] = [
  {
    id: 1, slug: "onboarding", cover: 3, screens: [1, 3, 6],
    title: ["First launch and onboarding", "首次啟動與新手導覽", "首次启动与新手导览"],
    goal: ["I want to see what my alumni account offers before I sign in.", "我想在登入前了解校友帳戶提供哪些服務。", "我想在登录前了解校友账户提供哪些服务。"],
    steps: [
      ["Check the version and service status at launch.", "啟動時檢查版本及服務狀態。", "启动时检查版本及服务状态。"],
      ["Swipe through the slides and tap Get Started on the last one.", "滑動瀏覽導覽，在最後一頁點選「Get Started」。", "滑动浏览导览，在最后一页点击「Get Started」。"],
      ["Open Home and skip the tour on the next launch.", "進入主頁，下次啟動時略過導覽。", "进入首页，下次启动时略过导览。"],
    ],
  },
  {
    id: 2, slug: "update", cover: 2, screens: [1, 2],
    title: ["Required app updates", "強制更新", "强制更新"],
    goal: ["I need to know when my version is too old to use the service.", "我需要知道目前版本是否仍可使用。"],
    steps: [
      ["Compare the installed version with the supported releases for this platform.", "比對目前版本和平台支援清單。", "比对目前版本和平台支援清单。"],
      ["If it is missing, show the update prompt before opening Home.", "若版本不在清單內，在進入主頁前顯示更新提示。", "若版本不在清单内，在进入首页前显示更新提示。"],
    ],
  },
  {
    id: 3, slug: "maintenance", cover: 35, screens: [1, 35, 26, 6],
    title: ["Service maintenance", "系統維護", "系统维护"],
    goal: ["I want to know when the service is down and get back in when it recovers.", "我希望得知系統維護狀態，並在服務恢復後繼續使用。", "我希望得知系统维护状态，并在服务恢复后继续使用。"],
    steps: [
      ["Check service availability during launch.", "啟動時檢查服務狀態。", "启动时检查服务状态。"],
      ["Show the maintenance message and offer a cached eCard if available.", "顯示維護訊息，如有快取則提供電子校友證。", "显示维护讯息，如有快取则提供电子校友证。"],
      ["Check again on return to the foreground and reopen Home after recovery.", "回到前景時再次檢查，服務恢復後開啟主頁。", "回到前景时再次检查，服务恢复后开启首页。"],
    ],
  },
  {
    id: 4, slug: "sign-in", cover: 4, screens: [6, 5, 4, 33],
    title: ["Sign-in and privacy consent", "登入與私隱同意", "登录与隐私同意"],
    goal: ["I want to use my HKUST account to access members-only services.", "我想用科大帳戶登入並使用會員服務。", "我想用科大账户登录并使用会员服务。"],
    steps: [
      ["Open Notifications while signed out and choose Login.", "未登入時進入通知頁，點選登入。", "未登录时进入通知页，点击登录。"],
      ["Sign in with the university Microsoft account.", "以大學的 Microsoft 帳戶登入。", "以大学的 Microsoft 账户登录。"],
      ["On first sign-in, review and accept the privacy policy to continue.", "首次登入時閱讀並同意私隱政策。", "首次登录时阅读并同意隐私政策。"],
    ],
  },
  {
    id: 5, slug: "home", cover: 6, screens: [6, 7, 19, 18],
    title: ["Exploring the home screen", "探索主頁", "探索首页"],
    goal: ["I want to find services and catch up on campus news in one place.", "我想在主頁尋找服務及瀏覽校園消息。", "我想在首页寻找服务及浏览校园消息。"],
    steps: [
      ["Open Home to see highlights, service shortcuts, and news.", "開啟主頁瀏覽精選內容、服務捷徑及新聞。", "开启首页浏览精选内容、服务捷径及新闻。"],
      ["Dismiss the member announcement to mark it as read.", "關閉會員公告，將其標記為已讀。", "关闭会员公告，将其标记为已读。"],
      ["Open a highlight, return to Home, and select a news article.", "查看精選內容，返回主頁再點選新聞。", "查看精选内容，返回首页再点击新闻。"],
    ],
  },
  {
    id: 6, slug: "events", cover: 8, screens: [6, 8, 9, 10, 11, 36, 12],
    title: ["Event registration", "活動報名", "活动报名"],
    goal: ["I want to book places for myself and my guests and confirm that payment went through.", "我想為自己及同行者報名，並確認付款成功。", "我想为自己及同行者报名，并确认付款成功。"],
    steps: [
      ["Choose an event in Happenings and tap Register.", "在 Happenings 選擇活動並點選報名。", "在 Happenings 选择活动并点击报名。"],
      ["Enter ticket and guest details, then preview the registration.", "填寫門票及同行者資料，預覽報名內容。", "填写门票及同行者资料，预览报名内容。"],
      ["Choose a payment method and complete checkout.", "選擇付款方式並完成付款。", "选择付款方式并完成付款。"],
      ["Wait for transaction verification before showing the registration result.", "待交易確認後顯示報名結果。", "待交易确认后显示报名结果。"],
    ],
  },
  {
    id: 7, slug: "transit", cover: 13, screens: [6, 13],
    title: ["Live bus arrivals", "即時到站時間", "即时到站时间"],
    goal: ["I want to time my trip to campus without refreshing the timetable myself.", "我想根據到站時間安排出行，毋須手動刷新時間表。", "我想根据到站时间安排出行，毋须手动刷新时间表。"],
    steps: [
      ["Open USTransit from the Home shortcuts.", "從主頁開啟 USTransit。", "从首页开启 USTransit。"],
      ["Find a bus or minibus route and check the next arrivals.", "找出巴士或小巴路線，查看預計到站時間。", "找出巴士或小巴路线，查看预计到站时间。"],
      ["Refresh arrival estimates every ten seconds while the schedule is visible.", "顯示時間表期間每十秒更新一次。", "显示时间表期间每十秒更新一次。"],
    ],
  },
  {
    id: 8, slug: "library", cover: 14, screens: [6, 14, 15],
    title: ["Library access", "圖書館服務", "图书馆服务"],
    goal: ["I want to apply for or renew my library borrowing rights.", "我想申請或續期圖書館借閱服務。", "我想申请或续期图书馆借阅服务。"],
    steps: [
      ["Open Library and check the status of each subscription.", "開啟圖書館頁面，查看各項服務狀態。", "开启图书馆页面，查看各项服务状态。"],
      ["Select a plan, check the email address, and submit.", "選擇計劃，確認電郵地址後提交。", "选择计划，确认电邮地址后提交。"],
      ["Verify the payment and refresh the library card.", "核實付款後更新圖書證。", "核实付款后更新图书证。"],
    ],
  },
  {
    id: 9, slug: "jobs", cover: 16, screens: [6, 16, 17],
    title: ["Searching the job board", "搜尋職位", "搜寻职位"],
    goal: ["I want to narrow down alumni vacancies and read the full job description.", "我想篩選校友職位空缺及閱讀職位詳情。", "我想筛选校友职位空缺及阅读职位详情。"],
    steps: [
      ["Open Job Board and read the disclaimer.", "開啟職位頁面並閱讀免責聲明。", "开启职位页面并阅读免责声明。"],
      ["Enter keywords and select filters.", "輸入關鍵字並選擇篩選條件。", "输入关键字并选择筛选条件。"],
      ["Open a listing to review the role, then return to the results.", "開啟職位詳情，再返回搜尋結果。", "开启职位详情，再返回搜寻结果。"],
    ],
  },
  {
    id: 10, slug: "notifications", cover: 20, screens: [6, 20, 9],
    title: ["Following a notification", "透過通知開啟活動", "通过通知开启活动"],
    goal: ["I want to jump straight from an alert to the event it describes.", "我想透過通知直接查看相關活動。", "我想通过通知直接查看相关活动。"],
    steps: [
      ["Open the Notifications tab and select an unread alert.", "進入通知分頁，選擇未讀訊息。", "进入通知分页，选择未读讯息。"],
      ["Mark the message as read and open the event identified in the alert.", "將訊息標記為已讀，按通知中的活動編號開啟詳情。", "将讯息标记为已读，按通知中的活动编号开启详情。"],
    ],
  },
  {
    id: 11, slug: "settings", cover: 21, screens: [6, 21, 22, 23, 24, 25],
    title: ["Profile and app lock", "個人資料與應用程式鎖", "个人资料与应用锁"],
    goal: ["I want to manage my contact details, notifications, and passcode.", "我想管理聯絡資料、通知及密碼。", "我想管理联络资料、通知及密码。"],
    steps: [
      ["Open Me, edit contact details, and confirm the changes.", "在個人分頁更改聯絡資料並確認。", "在个人分页更改联络资料并确认。"],
      ["Choose which push notification categories to receive.", "選擇要接收的推送通知類別。", "选择要接收的推送通知类别。"],
      ["Turn on App Lock, set a four-digit PIN, and confirm it.", "啟用應用程式鎖，設定並確認四位數密碼。", "启用应用锁，设置并确认四位数密码。"],
    ],
  },
  {
    id: 12, slug: "logout", cover: 33, screens: [21, 33, 3],
    title: ["Privacy and sign-out", "私隱政策與登出", "隐私政策与登出"],
    goal: ["I want to review how my data is used and end my session on a shared device.", "我想了解資料用途，並在共用裝置上登出。", "我想了解资料用途，并在共用设备上登出。"],
    steps: [
      ["Review the terms and privacy policy from Me.", "在個人分頁查看服務條款及私隱政策。", "在个人分页查看服务条款及隐私政策。"],
      ["Choose Logout to clear the session and return to onboarding.", "選擇登出以清除登入狀態並返回新手導覽。", "选择登出以清除登录状态并返回新手导览。"],
    ],
  },
  {
    id: 13, slug: "ecard", cover: 26, screens: [6, 26, 41],
    title: ["Using the Alumni eCard", "使用電子校友證", "使用电子校友证"],
    goal: ["I want to show my alumni identity and service cards at a campus entrance.", "我想在校園入口出示校友證或服務證。", "我想在校园入口出示校友证或服务证。"],
    steps: [
      ["Open the eCard button on Home.", "點選主頁的電子校友證按鈕。", "点击首页的电子校友证按钮。"],
      ["Swipe between cards and tap one to expand it.", "滑動切換卡片，點選即可放大。", "滑动切换卡片，点击即可放大。"],
      ["Return to the code view. The QR code refreshes every 30 seconds and cards reload every 15 minutes.", "返回二維碼頁面。二維碼每 30 秒更新，卡片每 15 分鐘重新載入。", "返回二维码页面。二维码每 30 秒更新，卡片每 15 分钟重新加载。"],
    ],
  },
  {
    id: 14, slug: "savings", cover: 27, screens: [6, 27, 28, 42, 43, 47],
    title: ["Redeeming a coupon", "兌換優惠券", "兑换优惠券"],
    goal: ["I want to compare alumni discounts and redeem an offer at the counter.", "我想比較校友折扣並在櫃檯兌換優惠。", "我想比较校友折扣并在柜台兑换优惠。"],
    steps: [
      ["Open Savings and read the terms of an offer.", "開啟優惠頁，查閱優惠條款。", "开启优惠页，查阅优惠条款。"],
      ["Switch to Coupons and select an available coupon.", "切換至優惠券分頁並選擇可用的優惠券。", "切换至优惠券分页并选择可用的优惠券。"],
      ["Confirm redemption and show the resulting QR code.", "確認兌換後出示二維碼。", "确认兑换后出示二维码。"],
    ],
  },
  {
    id: 15, slug: "parking", cover: 44, screens: [44, 29],
    title: ["Campus parking", "校園泊車", "校园停车"],
    goal: ["I want to confirm my parking benefit is valid and show it at the gate.", "我想確認泊車優惠仍然有效，並在閘口出示。", "我想确认停车优惠仍然有效，并在闸口出示。"],
    steps: [
      ["Open Parking and select an available privilege.", "開啟泊車頁面並選擇優惠。", "开启停车页面并选择优惠。"],
      ["Check its validity and present the QR code or barcode.", "查看有效期並出示二維碼或條碼。", "查看有效期并出示二维码或条码。"],
    ],
  },
  {
    id: 16, slug: "booking", cover: 31, screens: [6, 30, 31],
    title: ["Booking a sports facility", "預訂體育設施", "预订体育设施"],
    goal: ["I want to reserve an available court and check my upcoming bookings.", "我想預訂可用場地並查看預約紀錄。", "我想预订可用场地并查看预约纪录。"],
    steps: [
      ["Open Sports and select a facility type.", "開啟體育頁並選擇設施類別。", "开启体育页并选择设施类别。"],
      ["Choose an available date and time, then reserve the slot.", "選擇可用日期及時段並預訂。", "选择可用日期及时段并预订。"],
      ["Check that the booking appears in upcoming reservations.", "確認預訂已列在即將使用的場地清單。", "确认预订已列在即将使用的场地清单。"],
    ],
  },
  {
    id: 17, slug: "webviews", cover: 37, screens: [6, 37, 39, 38],
    title: ["University web services", "大學網上服務", "大学网上服务"],
    goal: ["I want to request transcripts and access university services without leaving the app.", "我想在應用程式內申請成績單並使用大學服務。", "我想在应用内申请成绩单并使用大学服务。"],
    steps: [
      ["Open Give to UST in the embedded browser.", "透過內置瀏覽器開啟 Give to UST。", "通过内置浏览器开启 Give to UST。"],
      ["Return to Home and open Transcript or Help in the same browser layout.", "返回主頁，使用相同的瀏覽器介面開啟成績單或支援頁面。", "返回首页，使用相同的浏览器介面开启成绩单或支援页面。"],
    ],
  },
  {
    id: 18, slug: "photo", cover: 34, screens: [1, 34, 46, 6],
    title: ["Uploading an eCard photo", "上載校友證相片", "上传校友证照片"],
    goal: ["I need to supply a portrait so my digital alumni card can be issued.", "我需要提交證件相片以申領電子校友證。", "我需要提交证件照片以申领电子校友证。"],
    steps: [
      ["Prompt for a photo when the profile has no card barcode.", "如用戶資料缺少校友證條碼，提示上載相片。", "如用户资料缺少校友证条码，提示上传照片。"],
      ["Take or select a photo and crop it to 750 × 1000 pixels.", "拍攝或選擇相片並裁剪為 750 × 1000 像素。", "拍摄或选择照片并裁剪为 750 × 1000 像素。"],
      ["Confirm the upload and reload the profile before opening Home.", "確認上載，重新載入個人資料後進入主頁。", "确认上传，重新加载个人资料后进入首页。"],
    ],
  },
  {
    id: 19, slug: "external-events", cover: 40, screens: [9, 40],
    title: ["External event sign-up", "外部活動報名", "外部活动报名"],
    goal: ["I want to finish registration on the event organizer’s website.", "我想透過活動主辦機構的網站完成報名。", "我想通过活动主办机构的网站完成报名。"],
    steps: [
      ["Tap Register on an event with an external registration link.", "在設有外部報名連結的活動頁點選報名。", "在设有外部报名连结的活动页点击报名。"],
      ["Open the organizer’s form in the in-app browser.", "在內置瀏覽器中開啟主辦機構的表格。", "在内置浏览器中开启主办机构的表格。"],
    ],
  },
  {
    id: 20, slug: "sports-access", cover: 45, screens: [6, 30, 45, 32, 15],
    title: ["Applying for sports access", "申請體育設施使用權", "申请体育设施使用权"],
    goal: ["I want to activate my sports membership so I can book a facility.", "我想啟用體育會籍以預訂場地。", "我想启用体育会籍以预订场地。"],
    steps: [
      ["Open Sports and check for an active subscription.", "開啟體育頁面並檢查會籍狀態。", "开启体育页面并检查会籍状态。"],
      ["If access is missing, choose Apply and complete the subscription payment.", "如未有使用權，選擇申請並繳付費用。", "如未有使用权，选择申请并缴付费用。"],
      ["Verify the subscription and return to facility booking.", "核實會籍後返回場地預訂頁面。", "核实会籍后返回场地预订页面。"],
    ],
  },
]

export const screenTitles: Translation[] = [
  ["Splash screen", "啟動畫面", "启动画面"], ["Update prompt", "更新提示"], ["Onboarding", "新手導覽", "新手导览"],
  ["University sign-in", "大學登入", "大学登录"], ["Login required", "需要登入", "需要登录"], ["Home", "主頁", "首页"],
  ["Announcement", "公告"], ["Happenings", "活動", "活动"], ["Event details", "活動詳情", "活动详情"],
  ["Registration form", "報名表格", "报名表格"], ["Registration preview", "預覽報名", "预览报名"], ["Registration result", "報名結果", "报名结果"],
  ["USTransit", "交通時間表", "交通时间表"], ["Library", "圖書館", "图书馆"], ["Subscription", "訂閱", "订阅"],
  ["Job board", "職位", "职位"], ["Job description", "職位詳情", "职位详情"], ["News", "新聞", "新闻"],
  ["Highlights", "精選內容", "精选内容"], ["Notifications", "通知"], ["Me", "個人分頁", "个人分页"],
  ["Edit profile", "編輯個人資料", "编辑个人资料"], ["Push preferences", "推送設定", "推送设置"], ["App lock", "應用程式鎖", "应用锁"],
  ["Passcode", "密碼", "密码"], ["Alumni eCard", "電子校友證", "电子校友证"], ["Savings", "優惠", "优惠"],
  ["Offer details", "優惠詳情", "优惠详情"], ["Parking code", "泊車條碼", "停车条码"], ["Facility booking", "場地預訂", "场地预订"],
  ["Booking calendar", "預訂日曆", "预订日历"], ["Sports application", "體育設施申請", "体育设施申请"], ["Privacy policy", "私隱政策", "隐私政策"],
  ["Profile photo", "個人相片", "个人照片"], ["Maintenance", "系統維護", "系统维护"], ["Payment", "付款"],
  ["Give to UST", "捐款"], ["Help", "支援"], ["Transcript", "成績單", "成绩单"],
  ["External registration", "外部報名", "外部报名"], ["Full eCard", "放大校友證", "放大校友证"], ["Coupons", "優惠券", "优惠券"],
  ["Redeem coupon", "兌換優惠券", "兑换优惠券"], ["Parking privileges", "泊車優惠", "停车优惠"], ["Apply for sports access", "申請使用權", "申请使用权"],
  ["Photo preview", "預覽相片", "预览照片"], ["Coupon QR code", "優惠券二維碼", "优惠券二维码"],
]
