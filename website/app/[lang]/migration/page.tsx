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
      heading: t("Choosing the first screen", "啟動時先顯示哪個畫面？", "启动时先显示哪个页面？"),
      text: t(
        "The React Native app restarts after sign-in or a profile photo upload. In SwiftUI, AppSession can run the launch checks again and use the result to choose the root view.",
        "原有的 React Native 程式會在用戶登入或上載個人相片後重新啟動。改用 SwiftUI 後，可由 AppSession 再次執行啟動檢查，按結果決定顯示哪個主畫面。",
        "原来的 React Native 应用会在用户登录或上传个人照片后重启。改用 SwiftUI 后，可以让 AppSession 重新执行启动检查，根据结果决定显示哪个根视图。",
      ),
      detail: t(
        "Check whether the server supports this version and whether the service is available. Then show the tour if needed. For a signed-in user, refresh the profile before checking the app lock. An empty barcode field means the user needs to upload a photo first.",
        "先確認伺服器是否支援目前版本、服務是否正常，再按需要顯示新手導覽。如用戶已登入，先更新個人資料。若條碼欄位留空，便要提示用戶上載相片，之後才檢查是否需要解鎖。",
        "先确认服务器是否支持当前版本、服务是否可用，再按需显示新手引导。如果用户已登录，先刷新个人资料。条码字段为空时，先提示用户上传照片，再检查是否需要解锁。",
      ),
      code: 'enum LaunchState {\n    case loading, updateRequired, maintenance\n    case onboarding, needsPhoto, locked, ready\n}',
      check: t(
        "Launch during maintenance. Once service resumes, bring the app back to the foreground. It should recheck availability and continue from the next launch step.",
        "在維護期間開啟程式。服務恢復後，將程式切回前景，確認程式會再次檢查服務狀態，繼續執行餘下的啟動步驟。",
        "在维护期间打开应用。服务恢复后，将应用切回前台，确认应用会重新检查服务状态，继续执行后续启动步骤。",
      ),
      ids: [1, 2, 3, 18],
    },
    {
      heading: t("Returning to an event after sign-in", "登入後返回原來的活動", "登录后回到刚才选择的活动"),
      text: t(
        "Alumni can browse events while signed out. Tapping Register takes them to sign-in and, on their first visit, the privacy policy. Save the event ID before opening either screen so they can resume registration.",
        "用戶毋須登入也能瀏覽活動。按「報名」後才需登入，首次登入還要閱讀私隱政策。開啟登入畫面前，先記下活動編號，讓用戶完成這些步驟後可以繼續報名。",
        "用户无需登录就能浏览活动。点击「报名」后才需要登录，首次登录还要阅读隐私政策。进入登录页前，先保存活动编号，方便用户完成这些步骤后继续报名。",
      ),
      detail: t(
        "In a TabView, give Home, Notifications and Me each its own NavigationStack. Keep the pending event ID in AppSession. After consent, fetch the event, open the form or the existing registration summary, then clear the ID.",
        "在 TabView 內，為「主頁」、「通知」和「我」各自建立一個 NavigationStack。由 AppSession 暫存活動編號。用戶同意私隱政策後，重新讀取活動資料，按報名狀態開啟表格或已有的報名紀錄，然後清除暫存的編號。",
        "在 TabView 里，为「首页」「通知」和「我」分别建立 NavigationStack。由 AppSession 暂存活动编号。用户同意隐私政策后，重新获取活动信息，根据报名状态打开表单或已有的报名记录，然后清除暂存的编号。",
      ),
      check: t(
        "Start a new registration while signed out. After consent, the correct form should open once. Going back to Home should leave it closed.",
        "在未登入時報名參加新活動。同意私隱政策後，應開啟該活動的報名表。返回主頁時，表格不應再次彈出。",
        "在未登录时报名参加新活动。同意隐私政策后，应打开对应的报名表。返回首页时，表单不应再次弹出。",
      ),
      ids: [4, 5, 6, 10],
    },
    {
      heading: t("Handling an expired session once", "登入逾時只提示一次", "登录过期只提示一次"),
      text: t(
        "A profile request and a notifications request can both return HTTP 200 after the session expires. The shared API client should read meta.code in each response. Codes 4031 and 4032 tell the app that the request lacks a valid token.",
        "登入逾時後，讀取個人資料和通知的請求仍可能同時收到 HTTP 200。共用的 API 客戶端要檢查每個回應的 meta.code。若值為 4031 或 4032，表示請求欠缺有效的登入憑證。",
        "登录过期后，读取个人资料和通知的请求仍可能同时收到 HTTP 200。共用的 API 客户端要检查每个响应里的 meta.code。值为 4031 或 4032 时，说明请求缺少有效令牌。",
      ),
      detail: t(
        "Store the token in Keychain and let AppSession handle the first failure for that session. Clear the token, reset the tabs and show one sign-in prompt. Keep the tour preference in UserDefaults so returning users can skip it.",
        "將憑證存入 Keychain。該次登入首次出現這類錯誤時，由 AppSession 清除憑證、重設各分頁，並提示用戶重新登入。另用 UserDefaults 記錄用戶是否看過新手導覽，免得再次播放。",
        "将令牌存入 Keychain。同一会话首次出现这类错误时，由 AppSession 清除令牌、重置各标签页，并提示用户重新登录。另用 UserDefaults 记录用户是否看过新手引导，避免重复展示。",
      ),
      check: t(
        "Send both requests with the same expired token. Expect one alert, a signed-out view on every tab and no repeat of the tour.",
        "用同一個已過期的憑證發出兩項請求。確認程式只提示一次，各分頁均回到未登入狀態，新手導覽亦不會重播。",
        "用同一个过期令牌发出两次请求。确认应用只提示一次，所有标签页都回到未登录状态，也不会重复显示新手引导。",
      ),
      ids: [11, 12],
    },
    {
      heading: t("When to show a receipt", "何時可以顯示收據？", "什么时候可以显示收据？"),
      text: t(
        "A payment window can close while the transaction is still pending. For a paid event, use the transaction ID from the checkout callback to check the status with the server. Show a receipt only once the server confirms payment. Free and waitlisted registrations skip checkout.",
        "付款視窗關閉時，交易可能仍在處理中。遇到收費活動，先用付款頁傳回的交易編號向伺服器查詢狀態，確認已付款才顯示收據。免費活動和輪候名額的報名可略過付款步驟。",
        "付款窗口关闭时，交易可能还在处理中。对于收费活动，先用付款页返回的交易编号向服务器查询状态，确认已付款后再显示收据。免费活动和候补报名可以跳过付款步骤。",
      ),
      detail: t(
        "Library and sports subscriptions use an invoice number instead. Save the number returned when the user applies, submit it for verification after checkout, then refresh the services the member can use.",
        "圖書館和體育設施的會籍則以發票號碼核實。先保存申請會籍時伺服器傳回的發票號碼，待結帳後提交核實。核實成功後，再更新會員可使用的服務清單。",
        "图书馆和体育设施的会员资格则通过发票号码核实。先保存申请时服务器返回的发票号码，结账后提交验证。验证通过后，再刷新会员可用的服务列表。",
      ),
      check: t(
        "Cancel a payment and try again. The cancelled attempt should produce no receipt. The retry should show one only after the server reports the transaction as paid.",
        "取消付款後再試一次。取消時不應顯示收據。重試後，須待伺服器確認已付款，才可顯示收據。",
        "取消付款后重试。取消时不应显示收据。重试后，只有服务器确认已付款，才显示收据。",
      ),
      ids: [6, 8, 20],
    },
    {
      heading: t("Which QR code to show at the gate", "回到校友證畫面時，該顯示哪個二維碼？", "回到校友证页面时，该显示哪个二维码？"),
      text: t(
        "The original app reloads the eCard every 15 minutes and requests a new QR code every 30 seconds. A cached card can still be useful during maintenance, but its presence says nothing about whether the last code is valid.",
        "原版程式每 15 分鐘重新載入電子校友證，每 30 秒索取一次新二維碼。維護期間仍可查看快取的校友證，但上次取得的二維碼可能已經過期。",
        "原应用每 15 分钟重新加载电子校友证，每 30 秒请求一次新二维码。维护期间仍可查看缓存的校友证，但上次获取的二维码可能已经过期。",
      ),
      detail: t(
        "Run both refresh tasks only while the card is visible and the app is active. When the user leaves, cancel both tasks and restore the previous screen brightness. On return, check the QR expiry time before displaying the code. If it has expired, request a new one immediately.",
        "只在程式處於前景且正在顯示校友證時執行這兩項更新。離開畫面時，停止更新並還原螢幕亮度。返回時，先檢查二維碼的到期時間才顯示。如已過期，立即索取新碼。",
        "仅在应用处于前台且校友证可见时执行这两项刷新任务。离开页面时，停止刷新并恢复原来的屏幕亮度。返回时，先检查二维码的过期时间再显示。如果已经过期，立即请求新码。",
      ),
      check: t(
        "Switch apps until the code expires. Check that brightness returns to its previous level while away. On return, the expired code should stay hidden and each refresh task should run just once per interval.",
        "切換至另一個程式，確認螢幕亮度已還原。待二維碼過期後再返回，確認畫面沒有顯示舊碼，每項更新亦只按各自的間隔執行一次。",
        "切换到另一个应用，确认屏幕亮度已恢复。等二维码过期后再返回，确认页面没有显示旧码，每项刷新任务也只按各自的间隔执行一次。",
      ),
      ids: [13],
    },
  ]
  return <article className="post">
      <PageHeader lang={lang} tag={meta.tag} title={l.guide} dek={t(...meta.excerpt)} />
      <figure className="post-cover cover"><Diagram /></figure>
      <div className="prose">
        {sections.map(s => <section key={s.heading}>
          <h2>{s.heading}</h2>
          <p>{s.text}</p>
          <p>{s.detail}</p>
          {s.code && <pre><code>{s.code}</code></pre>}
          <aside className="callout"><strong>{t("How to test it", "驗收測試", "验收测试")}</strong><p>{s.check}</p></aside>
          <div className="related">
            {stories.filter(story => s.ids.includes(story.id)).map(story =>
              <Link className="text-link" href={'/' + lang + '/stories#' + story.slug} key={story.id}>{t(...story.title)} <ArrowRight /></Link>)}
          </div>
        </section>)}
      </div>
    </article>
}
