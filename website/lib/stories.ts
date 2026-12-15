import type { Translation } from "./locale"

export type Story = {
  id: number
  slug: string
  title: Translation
  goal: Translation
  steps: Translation[]
  screens: number[]
  cover: number
  originalId?: number
  originalScreen?: number
}

export const stories: Story[] = [
  {
    id: 1, slug: "onboarding", cover: 3, screens: [1, 48, 49, 50, 3, 6],
    title: ["First launch and onboarding", "首次啟動與新手導覽", "首次启动与新手导览"],
    goal: ["I want to see what my alumni account offers before I sign in.", "我想在登入前了解校友帳戶提供哪些服務。", "我想在登录前了解校友账户提供哪些服务。"],
    steps: [
      ["Check the version and service status at launch.", "啟動時檢查版本及服務狀態。", "启动时检查版本及服务状态。"],
      ["See how the Alum eCard gives you access to campus services.", "了解如何使用電子校友證享用校園服務。", "了解如何使用电子校友证享用校园服务。"],
      ["Swipe to explore library access and sports bookings.", "滑動查看圖書館服務及體育設施預訂。", "滑动查看图书馆服务及体育设施预订。"],
      ["Discover dining and parking discounts for alumni.", "查看校友餐飲及泊車優惠。", "查看校友餐饮及停车优惠。"],
      ["On the Job Board slide, tap Get Started.", "在職位資訊頁點選「Get Started」。", "在职位信息页点击「Get Started」。"],
      ["Open Home and skip the tour on the next launch.", "進入主頁，下次啟動時略過導覽。", "进入首页，下次启动时略过导览。"],
    ],
  },
  {
    id: 2, slug: "update", cover: 2, screens: [1, 2],
    title: ["Required app updates", "強制更新", "强制更新"],
    goal: ["I need to know when my version is too old to use the service.", "我需要知道目前版本是否仍可使用。"],
    steps: [
      ["Compare the installed version with the supported releases for this platform.", "比對目前版本和平台支援清單。", "比对目前版本和平台支援清单。"],
      ["If your version is no longer supported, review what’s new and tap Update now.", "若目前版本已不受支援，請查看更新內容並點選「立即更新」。", "若当前版本已不受支持，请查看更新内容并点击“立即更新”。"],
    ],
  },
  {
    id: 3, slug: "maintenance", cover: 35, screens: [1, 35, 60, 6],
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
    id: 6, slug: "events", cover: 8, screens: [6, 8, 9, 10, 11, 36, 65, 12],
    title: ["Event registration", "活動報名", "活动报名"],
    goal: ["I want to book places for myself and my guests and confirm that payment went through.", "我想為自己及同行者報名，並確認付款成功。", "我想为自己及同行者报名，并确认付款成功。"],
    steps: [
      ["Choose an event in Happenings and tap Register.", "在 Happenings 選擇活動並點選報名。", "在 Happenings 选择活动并点击报名。"],
      ["Enter ticket and guest details, then preview the registration.", "填寫門票及同行者資料，預覽報名內容。", "填写门票及同行者资料，预览报名内容。"],
      ["Choose Apple Pay on iPhone or Google Pay on Android. You can also pay by card.", "iPhone 可選 Apple Pay，Android 可選 Google Pay，也可用信用卡付款。", "iPhone 可选 Apple Pay，Android 可选 Google Pay，也可以用银行卡付款。"],
      ["Review the card and HK$280 total, then confirm. This demo makes no charge.", "核對付款卡及港幣 280 元總額後確認付款。示範不會扣款。", "核对银行卡和 280 港元的总额后确认付款。演示不会扣款。"],
      ["After payment, check the time and venue on your event pass. Show it at the entrance.", "付款後在入場證上核對時間和地點，入場時出示即可。", "付款后在入场凭证上核对时间和地点，入场时出示即可。"],
    ],
  },
  {
    id: 7, slug: "transit", cover: 13, screens: [6, 13, 59],
    title: ["Live bus arrivals", "即時到站時間", "即时到站时间"],
    goal: ["I want to time my trip to campus without refreshing the timetable myself.", "我想根據到站時間安排出行，毋須手動刷新時間表。", "我想根据到站时间安排出行，毋须手动刷新时间表。"],
    steps: [
      ["Open USTransit from the Home shortcuts.", "從主頁開啟 USTransit。", "从首页开启 USTransit。"],
      ["Tap 11M below the map to see its stops.", "點選地圖下方的 11M，展開沿途車站。", "点击地图下方的 11M，展开沿途车站。"],
      ["Select a stop in the app to see arrivals. Estimates refresh every ten seconds.", "在應用程式中點選車站，查看每十秒更新的預計到站時間。", "在应用中点击车站，查看每十秒更新的预计到站时间。"],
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
      ["Tap the bell in the toolbar and select an unread alert.", "點選工具列的鈴鐺，再選擇未讀通知。", "点击工具栏的铃铛，再选择未读通知。"],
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
      ["Set and confirm a four-digit PIN. You can also enable Face ID, Touch ID or Android biometric unlock.", "設定並確認四位數密碼，亦可啟用 Face ID、Touch ID 或 Android 生物辨識解鎖。", "设置并确认四位数密码，还可启用 Face ID、Touch ID 或 Android 生物识别解锁。"],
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
      ["Tap Ecards in the bottom bar.", "點選底部的「Ecards」。", "点击底部的“Ecards”。"],
      ["Tap a card in the stack to open it.", "輕觸疊放的卡證即可開啟。", "轻点叠放的卡片即可打开。"],
      ["Show the QR code or barcode. Go back to choose another card.", "出示二維碼或條碼。返回即可選擇其他卡證。", "出示二维码或条码。返回即可选择其他卡片。"],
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
  {
    id: 21, slug: "wallet", cover: 51, screens: [51, 52, 53, 54], originalId: 13,
    title: ["Alumni eCard in Wallet", "將電子校友證加入錢包", "将电子校友证加入钱包"],
    goal: ["I want to enter without opening Alumni. Compare the original eCard with a proposed Wallet pilot.", "我想毋須開啟校友應用程式便可入場。比較原版電子校友證與錢包試用方案。", "我希望无需打开校友应用即可入场。对比原版电子校友证与钱包试用方案。"],
    steps: [
      ["Tap a card in the stack to see its code and which entrances accept Wallet QR.", "輕觸疊放的卡證，查看條碼及哪些入口接受錢包二維碼。", "轻点叠放的卡片，查看条码和哪些入口支持钱包二维码。"],
      ["Check your name, membership and expiry before saving to Apple Wallet or Google Wallet.", "核對姓名、會籍和有效期，再加入 Apple 錢包或 Google 錢包。", "核对姓名、会籍和有效期，再加入 Apple 钱包或 Google 钱包。"],
      ["Show the saved QR at the library. Tap entry requires separate approval.", "在圖書館出示錢包二維碼。感應式入場須另行獲批。", "在图书馆出示钱包二维码。感应式入场须另行获批。"],
      ["Lost your phone? Revoke all copies of that QR and request a replacement.", "手機遺失？撤銷該二維碼的所有副本，再申請補領。", "手机丢失？撤销该二维码的所有副本，再申请补领。"],
    ],
  },
  {
    id: 22, slug: "path-advisor", cover: 61, screens: [61, 64, 62, 63], originalScreen: 6,
    title: ["Path Advisor", "校園地圖", "校园地图"],
    goal: ["I want to walk from North Gate to the Library. The original app links to a web map. The native demos show a sample walk.",
      "我想從北閘步行到圖書館。原版連至網上地圖，兩個原生版本則示範步行路線。",
      "我想从北门步行到图书馆。原版链接到网页地图，两个原生版本则演示步行路线。"],
    steps: [
      ["Open Path Advisor from Home. Check that the route starts at North Gate.", "從主頁開啟校園地圖，確認起點為北閘。", "从首页打开校园地图，确认起点为北门。"],
      ["Tap Atrium to see its location in the Academic Building, then close the details.", "輕觸 Atrium 查看它在教學大樓的位置，然後關閉詳情。", "轻点 Atrium 查看它在教学楼的位置，然后关闭详情。"],
      ["Open Destination and search for Library. Select the main entrance.", "開啟目的地選單，搜尋 Library，選取圖書館正門。", "打开目的地列表，搜索 Library，选择图书馆正门。"],
      ["Show the walking route via Piazza and Atrium. For live directions, tap Open live map.", "查看途經廣場和中庭的步行路線。輕觸「Open live map」查詢實際路線。", "查看途经广场和中庭的步行路线。轻点“Open live map”查询实际路线。"],
    ],
  },
  {
    id: 23, slug: "ask-alumni", cover: 58, screens: [55, 56, 66, 67, 57, 58, 9],
    title: ["Ask Alumni", "校友助理", "校友助手"],
    goal: ["Find an event, check bus times or look up a court booking. This demo uses sample answers to illustrate on-device assistance with Apple Intelligence or Gemini Nano via Google AICore.",
      "查詢活動、巴士班次或場地預訂。示範以預設回覆展示 Apple Intelligence 或透過 Google AICore 運行的 Gemini Nano 如何在裝置上提供協助。",
      "查询活动、公交班次或场地预订。演示用示例回复展示 Apple Intelligence 或通过 Google AICore 运行的 Gemini Nano 如何在设备上提供帮助。"],
    steps: [
      ["Tap the sparkles icon. In the original app, open Happenings to find events.", "點選星光圖示。原版請開啟 Happenings 查看活動。", "点击星光图标。原版请打开 Happenings 查看活动。"],
      ["Type a question or choose a suggestion about events, buses or court bookings.", "輸入問題，或從活動、巴士及場地預訂中選擇建議問題。", "输入问题，或从活动、公交和场地预订中选择建议问题。"],
      ["Ask when the next 11M leaves for Hang Hau. Open USTransit for the route.", "查詢下一班往坑口的 11M 何時開出，點選 USTransit 查看路線。", "询问下一班去坑口的 11M 何时发车，打开 USTransit 查看路线。"],
      ["Ask about your court bookings and open the booking list to check the times.", "查詢已預訂的場地，再開啟預訂清單核對時間。", "查询已预订的场地，再打开预订列表核对时间。"],
      ["Review the sample voice transcript, then tap Send to ask about the next event.", "核對示範語音轉寫文字，再點選「Send」查詢下一場活動。", "核对示例语音转写文本，再点击“Send”询问下一场活动。"],
      ["Read or listen to the answer. Check the Mixer’s time, venue and price.", "閱讀或聆聽回覆，查看新年聚會的時間、地點和費用。", "阅读或收听回复，查看新年聚会的时间、地点和费用。"],
      ["Tap View event to open Event details. Register only when you’re ready.", "點選「View event」開啟活動詳情，再決定是否報名。", "点击“View event”打开活动详情，再决定是否报名。"],
    ],
  },
]

export const screenTitles: Translation[] = [
  ["Splash screen", "啟動畫面", "启动画面"], ["Update prompt", "更新提示"], ["Job Board · 4/4", "職位資訊 · 4/4", "职位信息 · 4/4"],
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
  ["Alum eCard · 1/4", "電子校友證 · 1/4", "电子校友证 · 1/4"],
  ["Library and Sports · 2/4", "圖書館及體育設施 · 2/4", "图书馆及体育设施 · 2/4"],
  ["Savings · 3/4", "校友優惠 · 3/4", "校友优惠 · 3/4"],
  ["Wallet eligibility", "錢包使用資格", "钱包使用资格"],
  ["Save preview", "儲存預覽", "保存预览"],
  ["Wallet QR", "錢包二維碼", "钱包二维码"],
  ["Manage Wallet", "管理錢包", "管理钱包"],
  ["Assistant on Home", "主頁的校友助理", "首页的校友助手"],
  ["Suggested questions", "建議問題", "建议问题"],
  ["Voice transcript", "語音轉寫", "语音转写"],
  ["Event answer", "活動回覆", "活动回复"],
  ["11M stops and arrivals", "11M 車站及到站時間", "11M 车站及到站时间"],
  ["Saved eCards during maintenance", "維護期間已儲存的校友證", "维护期间已保存的校友证"],
  ["Path Advisor", "校園地圖", "校园地图"],
  ["Choose a destination", "選擇目的地", "选择目的地"],
  ["Walking route", "步行路線", "步行路线"],
  ["Campus location", "校園地標", "校园地标"],
  ["Wallet payment review", "錢包付款確認", "钱包付款确认"],
  ["Next bus", "下一班巴士", "下一班公交车"],
  ["Court bookings", "場地預訂紀錄", "场地预订记录"],
]
