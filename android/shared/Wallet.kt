package lab.alumni

import android.app.Activity
import androidx.activity.compose.BackHandler
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.*
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.google.android.gms.pay.Pay
import com.google.android.gms.pay.PayApiAvailabilityStatus
import com.google.android.gms.pay.PayClient
import com.google.zxing.BarcodeFormat
import com.google.zxing.MultiFormatWriter
import java.util.Locale
import kotlinx.coroutines.*
import lab.alumni.api.apis.WalletApi
import lab.alumni.api.apis.ProfileApi
import lab.alumni.api.models.*
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory

private fun t(en: String, zh: String) = if (Locale.getDefault().language == "zh") zh else en
private fun now() = (System.currentTimeMillis() / 1000).toInt()

class WalletSession {
    companion object { const val REQUEST = 2621 }
    private var profile: ProfileApi? = null
    var api by mutableStateOf<WalletApi?>(null)
    var cards by mutableStateOf<List<WalletCard>>(emptyList())
    var selectedId by mutableStateOf<String?>(null)
    var saved by mutableStateOf<String?>(null)
    var foreground by mutableIntStateOf(0)
    var failed by mutableStateOf(false)
    var busy by mutableStateOf(false)
    var awaiting: String? = null

    fun onResult(code: Int) {
        if (code == Activity.RESULT_OK) saved = awaiting
        failed = code != Activity.RESULT_OK && code != Activity.RESULT_CANCELED
        awaiting = null
    }

    fun connect(token: String) {
        saved = null
        awaiting = null
        selectedId = null
        failed = false
        cards = emptyList()
        val retrofit = if (token.isBlank()) null else Retrofit.Builder().baseUrl(BuildConfig.API_BASE)
            .client(OkHttpClient.Builder().followRedirects(false).addInterceptor { chain ->
                chain.proceed(chain.request().newBuilder().header("Authorization", "Bearer $token").build())
            }.build()).addConverterFactory(GsonConverterFactory.create()).build()
        profile = retrofit?.create(ProfileApi::class.java)
        api = retrofit?.create(WalletApi::class.java)
    }

    // Keep legacy eCards usable without granting any Wallet privileges.
    private suspend fun appCards(profile: ProfileApi): List<WalletCard> {
        val response = requireNotNull(profile.listCards().body())
        check(response.meta.code == 200)
        val dynamic = try { profile.getCardCode().body() } catch (_: java.io.IOException) { null }
        val qr = dynamic?.takeIf { it.meta.code == 200 }?.data?.qrCode as? Map<*, *>
        return requireNotNull(response.data?.ecards).mapNotNull { item ->
            val fields = item as? Map<*, *> ?: return@mapNotNull null
            val id = fields["service_code"] as? String ?: return@mapNotNull null
            val barcode = fields["code_type"] == "barcode"
            val code = fields["code"] as? String
            val expiry = (qr?.get("expire_at_unix") as? Number)?.toInt()
            val rotating = !barcode && !code.isNullOrEmpty() && expiry != null && qr?.get("value") is String
            WalletCard(id, fields["card_name"] as? String ?: "HKUST Alumni", fields["service_name"] as? String ?: id,
                "—", true, emptyList(), emptyList(), if (rotating) qr?.get("value") as? String else code,
                if (barcode) WalletCard.CodeType.barcode else WalletCard.CodeType.qr, if (rotating) expiry else null)
        }
    }

    suspend fun refresh() {
        val client = api
        if (client == null) {
            val sample = saved?.let { listOf(WalletCredential(it, WalletCredential.Method.google,
                WalletCredential.Status.active)) }.orEmpty()
            val name = t("Chan Tai Man", "陳大文")
            cards = listOf(
                WalletCard("demo", name, t("Full member", "正式會員"), "2028-06-30", true,
                    listOf(WalletAccess(t("Library", "圖書館"), t("Main entrance", "正門"),
                        WalletAccess.Method.google, t("Rotating QR only", "只限動態二維碼"))),
                    sample, "DEMO-${now() / 30}", WalletCard.CodeType.qr),
                WalletCard("sports", name, t("Sports member", "體育會員"), "2027-09-30", true,
                    emptyList(), emptyList(), "DEMO39", WalletCard.CodeType.barcode))
        } else {
            val fallback = requireNotNull(profile)
            val result = try { requireNotNull(client.getWallet().body()).cards }
                catch (e: CancellationException) { throw e }
                catch (_: Exception) { appCards(fallback) }
            if (client === api) cards = result
        }
    }
}

enum class WalletSheet { Manage, Preview, Account }

@Composable
fun WalletOptions(expanded: Boolean, show: (WalletSheet) -> Unit) {
    val state = (LocalContext.current as MainActivity).wallet
    val feedback = LocalHapticFeedback.current
    var open by remember { mutableStateOf(false) }
    Box {
        IconButton(enabled = !state.busy, onClick = {
            feedback.performHapticFeedback(HapticFeedbackType.TextHandleMove)
            open = true
        }) { Icon(Icons.Default.MoreVert, t("Wallet options", "錢包選項")) }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            if (expanded && state.cards.isNotEmpty()) {
                DropdownMenuItem(text = { Text(t("Manage Wallet", "管理錢包")) }, onClick = {
                    open = false
                    show(WalletSheet.Manage)
                })
            }
            DropdownMenuItem(text = {
                Text(if (state.api == null) t("Connect pilot account", "連接試用帳戶") else t("Disconnect", "中斷連接"))
            }, onClick = {
                open = false
                if (state.api == null) show(WalletSheet.Account) else state.connect("")
            })
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AlumniWallet(expanded: Boolean, go: (Int) -> Unit, sheet: WalletSheet?, show: (WalletSheet?) -> Unit) {
    val activity = LocalContext.current as MainActivity
    val state = activity.wallet
    val client = state.api
    val sample = client == null
    val pay = remember { Pay.getClient(activity) }
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    var supported by remember { mutableStateOf(false) }
    var decision by remember { mutableStateOf<Pair<String, WalletCredential>?>(null) }
    var seconds by remember { mutableIntStateOf(now()) }

    fun action(block: suspend () -> Unit) {
        if (state.busy) return
        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        scope.launch {
            state.busy = true
            try {
                block()
                state.refresh()
            } catch (e: CancellationException) { throw e }
            catch (_: Exception) { state.failed = true }
            finally { state.busy = false }
        }
    }

    LaunchedEffect(Unit) {
        val preview = activity.intent.getStringExtra("previewWallet")
        if (BuildConfig.DEBUG && preview != null && sample) {
            state.saved = if (preview == "confirm") null else "preview"
            show(if (preview == "manage") WalletSheet.Manage else WalletSheet.Preview)
        }
        pay.getPayApiAvailabilityStatus(PayClient.RequestType.SAVE_PASSES)
            .addOnSuccessListener { supported = it == PayApiAvailabilityStatus.AVAILABLE }
    }
    LaunchedEffect(client, state.foreground) {
        while (isActive) {
            try { state.refresh() }
            catch (e: CancellationException) { throw e }
            catch (_: Exception) { state.failed = true }
            val selected = state.cards.firstOrNull { it.cardId == state.selectedId } ?: state.cards.firstOrNull()
            val expiry = selected?.codeExpires ?: Int.MAX_VALUE
            delay((expiry - now()).coerceIn(1, 30) * 1000L)
        }
    }
    LaunchedEffect(Unit) {
        while (isActive) {
            seconds = now()
            delay(1000)
        }
    }
    if (state.failed) AlertDialog(onDismissRequest = { state.failed = false },
        title = { Text(t("Wallet unavailable", "錢包無法使用")) },
        text = { Text(t("Check your session and connection before retrying.", "重試前請檢查登入及網絡狀態。")) },
        confirmButton = { TextButton(onClick = { state.failed = false; action {} }) { Text(t("Refresh", "更新")) } },
        dismissButton = { TextButton(onClick = { state.failed = false }) { Text(t("Close", "關閉")) } })
    if (state.busy) Dialog(onDismissRequest = {}) { CircularProgressIndicator() }
    LaunchedEffect(sheet, state.saved) {
        if (sheet != null || state.saved != null) haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
    }
    val card = state.cards.firstOrNull { it.cardId == state.selectedId } ?: state.cards.firstOrNull()
    if (card == null) {
        if (!sample) Text(t("No cards available", "暫無可用卡證"))
        return
    }
    val access = card.access.filter { it.method == WalletAccess.Method.google || it.method == WalletAccess.Method.androidTap }
    val added = card.credentials.any { it.credentialId == state.saved && it.status == WalletCredential.Status.active }
    fun submit(operation: String, id: String) {
        show(null)
        action {
            if (client == null) state.saved = if (operation == "revoke") null else "preview"
            else if (operation == "revoke") {
                check(client.revokeWallet(id).isSuccessful)
                if (state.saved == id) state.saved = null
            } else {
                val result = requireNotNull(when (operation) {
                    "tap" -> client.beginContactless(WalletProvision(id, WalletProvision.Method.androidTap))
                    "replace" -> client.replaceWallet(id)
                    else -> client.issueGoogle(WalletSelection(id))
                }.body())
                if (result.setupUrl != null) {
                    val url = Uri.parse(result.setupUrl)
                    require(url.scheme == "https")
                    activity.startActivity(Intent(Intent.ACTION_VIEW, url))
                } else {
                    state.awaiting = result.credential.credentialId
                    pay.savePassesJwt(requireNotNull(result.saveJwt), activity, WalletSession.REQUEST)
                }
            }
        }
    }

    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
        Column(Modifier.widthIn(max = 480.dp).fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp)) {
            if (!expanded) {
                CardStack(state.cards) { item ->
                    state.selectedId = item.cardId
                    go(41)
                }
                return@Column
            }
            CardDetails(card, sample, seconds)
            if (access.any { it.method == WalletAccess.Method.google }) {
                if (sample) Button(onClick = { show(WalletSheet.Preview) }) {
                    Icon(Icons.Default.Wallet, null)
                    Text(t("  Preview Google Wallet", "  預覽 Google 錢包"))
                } else {
                    if (added) Text(t("Added to Wallet", "已加入錢包"))
                    if (card.credentials.any { it.method == WalletCredential.Method.google && it.status == WalletCredential.Status.active })
                    TextButton(onClick = {
                        val intent = activity.packageManager.getLaunchIntentForPackage("com.google.android.apps.walletnfcrel")
                        if (intent != null) activity.startActivity(intent) else state.failed = true
                    }) { Text(t("Open Wallet", "開啟錢包")) }
                }
                if (!sample && !added && supported) {
                    Image(painterResource(R.drawable.add_to_wallet), t("Add to Google Wallet", "加入 Google 錢包"),
                        Modifier.padding(8.dp).height(50.dp).clickable { submit("google", card.cardId) })
                } else if (!sample && !added) Text(t("Wallet unavailable", "錢包無法使用"))
            }
            if (access.isNotEmpty()) Facilities(access)
        }
    }

    if (sheet != null) ModalBottomSheet(onDismissRequest = { show(null) },
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
            when (sheet) {
                WalletSheet.Account -> {
                    var token by remember { mutableStateOf("") }
                    OutlinedTextField(token, { token = it }, singleLine = true, visualTransformation = PasswordVisualTransformation(),
                        label = { Text(t("Pilot session token", "試用登入憑證")) })
                    Button(onClick = { show(null); state.connect(token) }, enabled = token.isNotBlank()) {
                        Text(t("Connect", "連接"))
                    }
                }
                WalletSheet.Preview -> {
                    Text(if (added) t("Saved preview", "已儲存預覽") else t("Wallet preview", "錢包預覽"),
                        style = MaterialTheme.typography.titleLarge)
                    Face(card, Modifier.widthIn(max = 480.dp))
                    Code("WALLET-SAMPLE-${seconds / 30}", false)
                    Text(t("Sample only • No campus access", "僅供示範，不能用於入場"))
                    if (added) Text(t("Library · Rotating QR only", "圖書館 · 只限動態二維碼"))
                    else Button(onClick = { state.saved = "preview"; action {} }) { Text(t("Simulate save", "模擬儲存")) }
                }
                WalletSheet.Manage -> {
                    Text(t("Manage Wallet", "管理錢包"), style = MaterialTheme.typography.headlineMedium)
                    Text(card.category + " · " + t("Valid until ", "有效期至 ") + card.validUntil.take(10))
                    Facilities(access)
                    if (access.any { it.method == WalletAccess.Method.androidTap })
                        Button(onClick = { submit("tap", card.cardId) }) { Text(t("Set up contactless", "設定感應式入場")) }
                    if (sample) Text(t("Preview only", "僅供預覽"))
                    if (card.credentials.isEmpty()) Text(t("No credentials issued", "尚未發出憑證"))
                    card.credentials.forEach { item ->
                        HorizontalDivider()
                        val status = when (item.status) {
                            WalletCredential.Status.active -> if (state.saved == item.credentialId) t("Added to Wallet", "已加入錢包")
                                else t("Issued · Check Wallet", "已發出 · 請查看錢包")
                            WalletCredential.Status.pending -> t("Awaiting provider", "等候供應商確認")
                            WalletCredential.Status.suspended -> t("Suspended", "已暫停")
                            else -> t("Revoked", "已撤銷")
                        }
                        Text((item.device ?: item.method.value.replaceFirstChar { it.uppercase() }) + " · " + status)
                        if (access.any { it.method.value == item.method.value })
                            OutlinedButton(onClick = { decision = "replace" to item }) { Text(t("Replace credential", "補領憑證")) }
                        if (item.status != WalletCredential.Status.revoked)
                            TextButton(onClick = { decision = "revoke" to item }) {
                                Text(t("Lost device · Revoke", "裝置遺失 · 撤銷"), color = MaterialTheme.colorScheme.error)
                            }
                    }
                }
            }
        }
    }
    decision?.let { (operation, item) ->
        AlertDialog(onDismissRequest = { decision = null }, title = { Text(t("Disable credential?", "停用憑證？")) },
            text = { Text(if (item.method.value.endsWith("Tap"))
                t("Only this credential will be suspended. Reader confirmation may take time.", "只會停用此憑證，讀卡器確認需時。")
                else t("Every copy of this QR will stop working, including synced devices.", "所有副本及已同步裝置上的二維碼都會失效。")) },
            confirmButton = { TextButton(onClick = { decision = null; submit(operation, item.credentialId) }) {
                Text(if (operation == "replace") t("Replace", "補領") else t("Revoke", "撤銷"))
            } }, dismissButton = { TextButton(onClick = { decision = null }) { Text(t("Cancel", "取消")) } })
    }
}

@Composable
private fun Face(card: WalletCard, modifier: Modifier = Modifier, tucked: Boolean = false, onClick: (() -> Unit)? = null) {
    val barcode = card.codeType == WalletCard.CodeType.barcode
    val colors = if (barcode) listOf(Color(0xff054047), Color(0xff05877a))
        else listOf(Color(0xff051f4f), Color(0xff0a61c2))
    val shape = RoundedCornerShape(22.dp)
    val service = card.access.firstOrNull { it.method == WalletAccess.Method.google || it.method == WalletAccess.Method.androidTap }
    val eligibility = if (service == null) t("In-app card only", "只限應用程式內使用")
        else (if (service.method == WalletAccess.Method.google) "Google Wallet" else t("Contactless", "感應式入場")) + " · " + service.service
    Column(modifier.fillMaxWidth().heightIn(min = if (tucked) 0.dp else 222.dp)
        .shadow(8.dp, shape).clip(shape).background(Brush.linearGradient(colors))
        .drawBehind {
            val w = size.width
            val h = size.height
            repeat(22) { i ->
                val offset = (i * 5).dp.toPx()
                val wave = Path().apply {
                    moveTo(w * .28f, h + 12.dp.toPx())
                    cubicTo(w * .75f, h - offset * .3f, w * .62f, h * .18f + offset * 1.6f,
                        w + 8.dp.toPx(), h * .24f + offset)
                }
                drawPath(wave, Color.White.copy(alpha = .21f), style = Stroke(.8.dp.toPx()))
            }
        }
        .then(if (onClick == null) Modifier else Modifier.clickable(role = Role.Button,
            onClickLabel = t("Show code and access details", "顯示條碼及入場詳情"), onClick = onClick))
        .padding(22.dp).padding(bottom = if (tucked) 20.dp else 0.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Icon(if (barcode) Icons.Default.ViewWeek else Icons.Default.QrCode, null, tint = Color.White)
            Column(Modifier.weight(1f)) {
                Text(card.category, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = Color.White)
                Text(eligibility, style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = .88f))
            }
            Icon(Icons.Default.School, null, tint = Color(0xffffd686))
        }
        if (!tucked) {
            Spacer(Modifier.height(38.dp))
            Text(card.name, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold, color = Color.White)
            Text(t("Valid until ", "有效期至 ") + card.validUntil.take(10),
                style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = .88f))
            Text("HKUST ALUMNI", Modifier.padding(top = 20.dp), style = MaterialTheme.typography.labelMedium,
                letterSpacing = 2.sp, color = Color.White)
        }
    }
}

@Composable
private fun Facilities(items: List<WalletAccess>) {
    if (items.isEmpty()) Text(t("In-app card only", "只限應用程式內使用"))
    items.forEach {
        val qr = it.method == WalletAccess.Method.google
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Icon(if (qr) Icons.Default.QrCode else Icons.Default.Nfc, null, tint = MaterialTheme.colorScheme.primary)
            Column {
                Text(it.service + " · " + it.entrance, style = MaterialTheme.typography.titleMedium)
                Text((if (qr) "Google Wallet" else t("Contactless", "感應式入場")) + " · " + it.instructions,
                    style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

@Composable
private fun Code(value: String, barcode: Boolean) {
    val image = remember(value, barcode) {
        runCatching {
            val matrix = MultiFormatWriter().encode(value, if (barcode) BarcodeFormat.CODE_39 else BarcodeFormat.QR_CODE,
                if (barcode) 1000 else 600, if (barcode) 300 else 600)
            val pixels = IntArray(matrix.width * matrix.height) { i ->
                if (matrix[i % matrix.width, i / matrix.width]) android.graphics.Color.BLACK else android.graphics.Color.WHITE
            }
            Bitmap.createBitmap(pixels, matrix.width, matrix.height, Bitmap.Config.ARGB_8888).asImageBitmap()
        }.getOrNull()
    }
    if (image != null) Image(image, if (barcode) "Code 39" else "QR",
        if (barcode) Modifier.fillMaxWidth().height(120.dp) else Modifier.size(200.dp), filterQuality = FilterQuality.None)
    else Text(t("Code unavailable", "暫無可用條碼"))
}

@Composable
private fun CardStack(cards: List<WalletCard>, select: (WalletCard) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy((-20).dp)) {
        cards.asReversed().forEach { item ->
            key(item.cardId) {
                Face(item, tucked = item != cards.first(), onClick = {
                    select(item)
                })
            }
        }
    }
    Text(t("Tap a card to show its code", "點選卡證以顯示條碼"),
        style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
private fun CardDetails(card: WalletCard, sample: Boolean, seconds: Int) {
    Face(card)
    if (!card.code.isNullOrEmpty() && (card.codeExpires ?: Int.MAX_VALUE) > seconds) {
        Code(if (sample && card.codeType == WalletCard.CodeType.qr) "DEMO-${seconds / 30}" else card.code, card.codeType == WalletCard.CodeType.barcode)
        if (card.codeType == WalletCard.CodeType.barcode) Text(card.code)
        if (card.codeType == WalletCard.CodeType.qr && (sample || card.codeExpires != null)) {
            val left = card.codeExpires?.minus(seconds) ?: (30 - seconds % 30)
            Text((if (sample) t("Sample · ", "示範 · ") else "") + t("Refresh in ${left}s", "更新倒數 ${left}秒"),
                style = MaterialTheme.typography.bodySmall)
        }
    } else Text(t("Code unavailable", "暫無可用條碼"))
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SavedCardsSheet(cards: List<WalletCard>, sample: Boolean, dismiss: () -> Unit) {
    var selected by remember { mutableStateOf<WalletCard?>(null) }
    val feedback = LocalHapticFeedback.current
    fun select(card: WalletCard?) {
        feedback.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        selected = card
    }
    ModalBottomSheet(
        modifier = Modifier.statusBarsPadding(),
        onDismissRequest = dismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        val card = selected
        BackHandler(card != null) { select(null) }
        Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally) {
            CenterAlignedTopAppBar(
                title = { Text(card?.category ?: t("Saved eCards", "已儲存的校友證")) },
                navigationIcon = {
                    if (card != null) IconButton(onClick = { select(null) }) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, t("Back", "返回"))
                    }
                },
                actions = {
                    IconButton(onClick = dismiss) { Icon(Icons.Default.Close, t("Close", "關閉")) }
                }
            )
            key(card?.cardId) {
                Column(Modifier.widthIn(max = 520.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    if (card == null) {
                        CardStack(cards, ::select)
                    } else {
                        var seconds by remember { mutableIntStateOf(now()) }
                        LaunchedEffect(Unit) {
                            while (isActive) {
                                seconds = now()
                                delay(1000)
                            }
                        }
                        CardDetails(card, sample, seconds)
                        val access = card.access.filter { it.method == WalletAccess.Method.google || it.method == WalletAccess.Method.androidTap }
                        if (access.isNotEmpty()) Facilities(access)
                    }
                }
            }
        }
    }
}
