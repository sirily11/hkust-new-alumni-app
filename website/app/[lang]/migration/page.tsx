import { pageMetadata } from "@/lib/metadata"
import { routeParams, type PageProps } from "@/lib/params"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Diagram, PageHeader } from "@/components/Articles"
import { labels, translate } from "@/lib/locale"
import { migrationPage as meta } from "@/lib/posts"
import { stories } from "@/lib/stories"

export async function generateMetadata({ params }: PageProps) {
  const { lang } = await routeParams(params)
  return pageMetadata(lang, "/migration", labels(lang).guide, translate(lang)(...meta.excerpt))
}

export default async function Migration({ params }: PageProps) {
  const { lang } = await routeParams(params)
  const t = translate(lang)
  const l = labels(lang)
  const sections = [
    {
      heading: t("Model launch as a sequence of states", "以狀態管理啟動流程", "以状态管理启动流程"),
      text: t("On Android, signing in or uploading a profile photo can restart the app. In SwiftUI, one AppSession can choose the root view. Check version support first, then service availability and onboarding. For a signed-in user, refresh the profile before deciding whether to request a photo or show the app lock.", "Android 版在登入或上載相片後可能會重新啟動。SwiftUI 可由 AppSession 決定根畫面。先檢查版本支援、服務狀態及新手導覽。如用戶已登入，先更新個人資料，再判斷是否需要上載相片或解鎖。", "Android 版在登录或上传照片后可能会重新启动。SwiftUI 可由 AppSession 决定根画面。先检查版本支援、服务状态及新手导览。如用户已登录，先更新个人资料，再判断是否需要上传照片或解锁。"),
      code: 'enum LaunchState {\n    case loading, updateRequired, maintenance\n    case onboarding, needsPhoto, locked, ready\n}',
      check: t("Bring the app back to the foreground after maintenance ends. It should recheck the service and continue without a manual restart.", "維護結束後將應用程式切回前景，應自動檢查服務並繼續啟動。", "维护结束后将应用切回前景，应自动检查服务并继续启动。"),
      ids: [1, 2, 3, 18],
    },
    {
      heading: t("Keep a navigation path for each tab", "為每個分頁保留導覽路徑", "为每个分页保留导览路径"),
      text: t("The Android router names roughly 43 scenes. Map Home, Notifications, and Me to a TabView, each with its own NavigationStack. Use a sheet for filters and a full-screen cover for payment. Keep a pending event ID while the user signs in and reviews the privacy policy.", "Android 版約有 43 個命名畫面。以 TabView 建立主頁、通知及個人分頁，各自使用 NavigationStack。篩選條件使用工作表，付款則採用全螢幕。登入及閱讀私隱政策期間，應保留待開啟的活動編號。", "Android 版约有 43 个命名画面。以 TabView 建立首页、通知及个人分页，各自使用 NavigationStack。筛选条件使用工作表，付款则采用全萤幕。登录及阅读隐私政策期间，应保留待开启的活动编号。"),
      check: t("Open an event notification while signed out. After consent, show that event exactly once.", "在未登入時開啟活動通知。同意私隱政策後，該活動詳情應只開啟一次。", "在未登录时开启活动通知。同意隐私政策后，该活动详情应只开启一次。"),
      ids: [4, 5, 10],
    },
    {
      heading: t("Give the session a single owner", "集中管理登入狀態", "集中管理登录状态"),
      text: t("Move the session token from AsyncStorage to Keychain. Decode the response envelope in one API client. When the server reports session expiry, clear the session and reset the navigation paths together. Keep onboarding preferences separate so a failed request cannot accidentally replay the tour.", "把登入憑證從 AsyncStorage 移至 Keychain。由共用 API 用戶端解讀回應。當伺服器指出登入已過期，同時清除登入狀態及重設導覽路徑。分開儲存導覽偏好，避免請求失敗時重播新手導覽。", "把登录凭证从 AsyncStorage 移至 Keychain。由共用 API 用户端解读回应。当伺服器指出登录已过期，同时清除登录状态及重设导览路径。分开储存导览偏好，避免请求失败时重播新手导览。"),
      check: t("Expire the session while multiple requests are running. Show a single alert and return to a consistent signed-out state.", "在多個請求進行時令登入過期。應只顯示一次提示，並讓所有畫面回到未登入狀態。", "在多个请求进行时令登录过期。应只显示一次提示，并让所有画面回到未登录状态。"),
      ids: [11, 12],
    },
    {
      heading: t("Verify the payment result", "核實付款結果", "核实付款结果"),
      text: t("A payment page closing tells us the user has left checkout. For an event, wait for the server to confirm the transaction before showing a receipt. For a subscription, verify the invoice and refresh the member’s access rights. Free and waitlisted registrations skip checkout.", "付款頁關閉只表示用戶已離開結帳流程。活動報名須待伺服器確認交易才顯示收據。訂閱則須核實發票並更新使用權。免費或候補報名可略過付款。", "付款页关闭只表示用户已离开结帐流程。活动报名须待伺服器确认交易才显示收据。订阅则须核实发票并更新使用权。免费或候补报名可略过付款。"),
      check: t("Cancel at checkout, then retry. Confirm the booking appears only after verification succeeds.", "在結帳時取消再重試。確認預訂只在付款核實成功後出現。", "在结帐时取消再重试。确认预订只在付款核实成功后出现。"),
      ids: [6, 8, 20],
    },
    {
      heading: t("Tie the eCard to view visibility", "只在顯示電子校友證時更新", "只在显示电子校友证时更新"),
      text: t("The card and its QR code run on different schedules. Reload the card every 15 minutes and the code every 30 seconds. Attach both tasks to the visible view, stop them when it disappears, and restore the user’s screen brightness on exit or backgrounding.", "校友證與二維碼的更新頻率不同。每 15 分鐘重新載入校友證，每 30 秒更新二維碼。只在畫面顯示時執行這兩項工作。離開或退到背景時停止更新，並還原螢幕亮度。", "校友证与二维码的更新频率不同。每 15 分钟重新加载校友证，每 30 秒更新二维码。只在画面显示时执行这两项工作。离开或退到背景时停止更新，并还原萤幕亮度。"),
      check: t("Switch apps with the eCard open and return. Check brightness, code expiry, and that only one refresh cycle is active.", "顯示校友證時切換應用程式再返回。檢查亮度及二維碼有效期，確保只有一組更新工作運行。", "显示校友证时切换应用再返回。检查亮度及二维码有效期，确保只有一组更新工作运行。"),
      ids: [13],
    },
  ]
  return <article className="post">
      <PageHeader lang={lang} tag={meta.tag} title={l.guide} dek={t(...meta.excerpt)} />
      <figure className="post-cover cover"><Diagram /></figure>
      <div className="prose">
        {sections.map(s => <section key={s.heading}>
          <h2>{s.heading}</h2><p>{s.text}</p>
          {s.code && <pre><code>{s.code}</code></pre>}
          <aside className="callout"><strong>{t("Parity check", "驗收測試", "验收测试")}</strong><p>{s.check}</p></aside>
          <div className="related">
            {stories.filter(story => s.ids.includes(story.id)).map(story =>
              <Link className="text-link" href={'/' + lang + '/stories#' + story.slug} key={story.id}>{t(...story.title)} <ArrowRight /></Link>)}
          </div>
        </section>)}
      </div>
    </article>
}
