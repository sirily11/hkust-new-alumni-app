import { routeParams, type PageProps } from "@/lib/params"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Diagram, PageHeader } from "@/components/Articles"
import { labels, translate } from "@/lib/locale"
import { migrationPage as meta } from "@/lib/posts"
import { stories } from "@/lib/stories"

export async function generateMetadata({ params }: PageProps) {
  const { lang } = await routeParams(params)
  return { title: labels(lang).guide + " · Alumni Lab", description: translate(lang)(...meta.excerpt) }
}

export default async function Migration({ params }: PageProps) {
  const { lang } = await routeParams(params)
  const t = translate(lang)
  const l = labels(lang)
  const sections = [
    {
      heading: t("Model launch as a sequence of states", "以狀態管理啟動流程"),
      text: t("On Android, signing in or uploading a profile photo can restart the app. In SwiftUI, one AppSession can choose the root view. Check version support first, then service availability and onboarding. For a signed-in user, refresh the profile before deciding whether to request a photo or show the app lock.", "Android 版在登入或上載相片後可能會重新啟動。SwiftUI 可由 AppSession 決定根畫面。先檢查版本支援、服務狀態及新手導覽。如用戶已登入，先更新個人資料，再判斷是否需要上載相片或解鎖。"),
      code: 'enum LaunchState {\n    case loading, updateRequired, maintenance\n    case onboarding, needsPhoto, locked, ready\n}',
      check: t("Bring the app back to the foreground after maintenance ends. It should recheck the service and continue without a manual restart.", "維護結束後將應用程式切回前景，應自動檢查服務並繼續啟動。"),
      ids: [1, 2, 3, 18],
    },
    {
      heading: t("Keep a navigation path for each tab", "為每個分頁保留導覽路徑"),
      text: t("The Android router names roughly 43 scenes. Map Home, Notifications, and Me to a TabView, each with its own NavigationStack. Use a sheet for filters and a full-screen cover for payment. Keep a pending event ID while the user signs in and reviews the privacy policy.", "Android 版約有 43 個命名畫面。以 TabView 建立主頁、通知及個人分頁，各自使用 NavigationStack。篩選條件使用工作表，付款則採用全螢幕。登入及閱讀私隱政策期間，應保留待開啟的活動編號。"),
      check: t("Open an event notification while signed out. After consent, show that event exactly once.", "在未登入時開啟活動通知。同意私隱政策後，該活動詳情應只開啟一次。"),
      ids: [4, 5, 10],
    },
    {
      heading: t("Give the session a single owner", "集中管理登入狀態"),
      text: t("Move the session token from AsyncStorage to Keychain. Decode the response envelope in one API client. When the server reports session expiry, clear the session and reset the navigation paths together. Keep onboarding preferences separate so a failed request cannot accidentally replay the tour.", "把登入憑證從 AsyncStorage 移至 Keychain。由共用 API 用戶端解讀回應。當伺服器指出登入已過期，同時清除登入狀態及重設導覽路徑。分開儲存導覽偏好，避免請求失敗時重播新手導覽。"),
      check: t("Expire the session while multiple requests are running. Show a single alert and return to a consistent signed-out state.", "在多個請求進行時令登入過期。應只顯示一次提示，並讓所有畫面回到未登入狀態。"),
      ids: [11, 12],
    },
    {
      heading: t("Verify the payment result", "核實付款結果"),
      text: t("A payment page closing tells us the user has left checkout. For an event, wait for the server to confirm the transaction before showing a receipt. For a subscription, verify the invoice and refresh the member’s access rights. Free and waitlisted registrations skip checkout.", "付款頁關閉只表示用戶已離開結帳流程。活動報名須待伺服器確認交易才顯示收據。訂閱則須核實發票並更新使用權。免費或候補報名可略過付款。"),
      check: t("Cancel at checkout, then retry. Confirm the booking appears only after verification succeeds.", "在結帳時取消再重試。確認預訂只在付款核實成功後出現。"),
      ids: [6, 8, 20],
    },
    {
      heading: t("Tie the eCard to view visibility", "只在顯示電子校友證時更新"),
      text: t("The card and its QR code run on different schedules. Reload the card every 15 minutes and the code every 30 seconds. Attach both tasks to the visible view, stop them when it disappears, and restore the user’s screen brightness on exit or backgrounding.", "校友證與二維碼的更新頻率不同。每 15 分鐘重新載入校友證，每 30 秒更新二維碼。只在畫面顯示時執行這兩項工作。離開或退到背景時停止更新，並還原螢幕亮度。"),
      check: t("Switch apps with the eCard open and return. Check brightness, code expiry, and that only one refresh cycle is active.", "顯示校友證時切換應用程式再返回。檢查亮度及二維碼有效期，確保只有一組更新工作運行。"),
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
          <aside className="callout"><strong>{t("Parity check", "驗收測試")}</strong><p>{s.check}</p></aside>
          <div className="related">
            {stories.filter(story => s.ids.includes(story.id)).map(story =>
              <Link className="text-link" href={'/' + lang + '/stories#' + story.slug} key={story.id}>{t(...story.title)} <ArrowRight /></Link>)}
          </div>
        </section>)}
      </div>
    </article>
}
