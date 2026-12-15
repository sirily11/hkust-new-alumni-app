import { translate, type Lang } from "@/lib/locale"
import { media } from "@/lib/comparison"

export function WalletEntry({ lang }: { lang: Lang }) {
  const t = translate(lang)
  return <aside className="wallet-entry">
    <h3>{t("Two ways in", "兩種入場方式", "两种入场方式")}</h3>
    <p>{t("Pilot examples only. The original app uses the in-app eCard throughout.",
      "以下僅為試用示例。原版全程使用應用程式內的電子校友證。", "以下仅为试用示例。原版全程使用应用内电子校友证。")}</p>
    <div>
      <figure>
        <div className="wallet-example">
          <img loading="lazy" src={media(lang === "en" ? "phone" : "iphone", "screen53.webp")}
            alt={t("Sample library QR in Wallet", "錢包圖書館二維碼示例", "钱包图书馆二维码示例")} />
        </div>
        <figcaption>
          <strong>{t("Library · QR only", "圖書館 · 只限二維碼", "图书馆 · 仅限二维码")}</strong>
          {t("Open Wallet and show the code. The proposed Apple pass uses a reusable QR. Google’s code rotates.",
             "開啟錢包出示二維碼。Apple 方案採用可重複使用的二維碼，Google 方案則定時更新。", "打开钱包出示二维码。Apple 方案使用可重复使用的二维码，Google 方案则定时更新。")}
        </figcaption>
      </figure>
      <figure>
        <div className="wallet-example">
          <svg viewBox="0 0 360 280" role="img" aria-label={t("Locked phone near a campus reader", "已鎖定的手機靠近校園讀卡器", "已锁定的手机靠近校园读卡器")}>
            <defs>
              <linearGradient id="phoneglass" x2="1" y2="1">
                <stop stopColor="#092764"/><stop offset="1" stopColor="#1289de"/>
              </linearGradient>
            </defs>
            <rect x="228" y="45" width="104" height="178" rx="22" fill="#788aa5"/>
            <rect x="222" y="40" width="104" height="178" rx="22" fill="#172842"/>
            <rect x="256" y="55" width="36" height="5" rx="2" fill="#5dddc6"/>
            <g fill="none" strokeLinecap="round" strokeWidth="4" stroke="#bad8ff">
              {[9,18,27].map(r => <path key={r} d={`M ${263+r} ${126-r} q ${r*.65} ${r} 0 ${r*2}`}/>)}
            </g>
            <text x="274" y="193" textAnchor="middle" fill="white" fontSize="13" letterSpacing="2">HKUST</text>
            <g transform="rotate(18 126 140)">
              <rect x="69" y="26" width="110" height="222" rx="24" fill="#0b1930" stroke="#8294ac" strokeWidth="3"/>
              <rect x="74" y="31" width="100" height="212" rx="20" fill="url(#phoneglass)"/>
              <rect x="105" y="37" width="38" height="10" rx="6" fill="#08182d"/>
              <rect x="115" y="87" width="18" height="14" rx="3" fill="white"/>
              <path d="M119 88v-5a5 5 0 0 1 10 0v5" fill="none" stroke="white" strokeWidth="3"/>
              <text x="124" y="138" fontSize="32" fill="white" textAnchor="middle">9:41</text>
              <rect x="99" y="231" width="50" height="4" rx="2" fill="white"/>
            </g>
            <path d="M186 75q13 9 9 26m0-36q20 13 13 37" fill="none" stroke="#3481ec" strokeLinecap="round" strokeWidth="4"/>
          </svg>
        </div>
        <figcaption>
          <strong>{t("Sports · Approved tap entry", "體育設施 · 須獲批感應式入場", "体育设施 · 须获批感应式入场")}</strong>
          {t("A separate access credential and compatible reader are required. Eligible iPhones can use Express Mode. Android wake and unlock rules depend on the device.",
             "須另設門禁憑證並配合兼容讀卡器。合資格的 iPhone 可使用特快模式。Android 喚醒及解鎖要求視裝置而定。", "须另设门禁凭证并配合兼容读卡器。符合条件的 iPhone 可使用快捷模式。Android 唤醒及解锁要求视设备而定。")}
        </figcaption>
      </figure>
    </div>
  </aside>
}
