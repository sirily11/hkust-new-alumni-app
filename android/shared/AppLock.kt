package lab.alumni

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricPrompt
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Backspace
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.fragment.app.FragmentActivity
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.KeyGenerator
import javax.crypto.Mac

class AppLock(private val activity: FragmentActivity) {
    private val prefs = activity.getSharedPreferences("app-lock", Context.MODE_PRIVATE)
    var enabled by mutableStateOf(prefs.contains("pin"))
        private set
    var locked by mutableStateOf(enabled)
        private set
    var biometrics by mutableStateOf(enabled && prefs.contains("biometric"))
        private set
    var available by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
    private var prompt: BiometricPrompt? = null

    fun refresh() {
        available = BiometricManager.from(activity).canAuthenticate(BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS
    }

    fun background() {
        val active = prompt
        prompt = null
        active?.cancelAuthentication()
        error = null
        locked = enabled
    }

    // Two non-exportable keys. The biometric key requires a fresh scan for each use.
    private fun mac(alias: String, create: Boolean): Mac {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        // Replace stale keys after enrollment changes or a previous passcode removal.
        if (create && store.containsAlias(alias)) store.deleteEntry(alias)
        val key = store.getKey(alias, null) ?: run {
            check(create)
            val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
                .setDigests(KeyProperties.DIGEST_SHA256)
                .setUserAuthenticationRequired(alias == "biometric")
            if (alias == "biometric") spec.setInvalidatedByBiometricEnrollment(true)
            KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, "AndroidKeyStore").run {
                init(spec.build())
                generateKey()
            }
        }
        return Mac.getInstance("HmacSHA256").apply { init(key) }
    }

    private fun save(edit: android.content.SharedPreferences.Editor): Boolean {
        if (!edit.commit()) {
            error = "Couldn’t save app lock settings. Try again."
            return false
        }
        enabled = prefs.contains("pin")
        biometrics = enabled && prefs.contains("biometric")
        return true
    }

    fun clear() = save(prefs.edit().clear())
    fun disableBiometrics() = save(prefs.edit().remove("biometric"))

    fun setPIN(pin: String): Boolean = try {
        val tag = mac("pin", !enabled).doFinal(pin.toByteArray())
        save(prefs.edit().putString("pin", Base64.encodeToString(tag, Base64.NO_WRAP)))
    } catch (_: Exception) {
        error = "Couldn’t save your passcode."
        false
    }

    fun verify(pin: String): Boolean {
        val remaining = prefs.getLong("retry", 0) - System.currentTimeMillis()
        if (remaining > 0) {
            error = "Try again in ${(remaining + 999) / 1000} seconds."
            return false
        }
        val tag = try {
            mac("pin", false).doFinal(pin.toByteArray())
        } catch (_: Exception) {
            error = "Unable to verify this passcode."
            return false
        }
        if (!MessageDigest.isEqual(tag, Base64.decode(prefs.getString("pin", ""), Base64.NO_WRAP))) {
            val failures = prefs.getInt("failures", 0) + 1
            val edit = prefs.edit().putInt("failures", failures)
            error = "Incorrect passcode. Try again."
            if (failures >= 5) {
                edit.putLong("retry", System.currentTimeMillis() + 30000)
                error = "Too many attempts. Try again in 30 seconds."
            }
            save(edit)
            return false
        }
        return unlock()
    }

    private fun unlock(): Boolean {
        if (!save(prefs.edit().remove("failures").remove("retry"))) return false
        locked = false
        return true
    }

    fun authenticate(onUnlock: (() -> Unit)? = null) {
        if (!enabled || prompt != null || (locked && !biometrics)) return
        val unlocking = onUnlock != null
        val operation = try {
            mac("biometric", !unlocking)
        } catch (_: Exception) {
            if (unlocking) disableBiometrics()
            error = "Biometrics unavailable. Use your passcode and set up biometric unlock again."
            return
        }
        lateinit var request: BiometricPrompt
        request = BiometricPrompt(activity, object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                if (prompt !== request) return
                prompt = null
                val tag = runCatching { result.cryptoObject?.mac?.doFinal("Alumni Rethink".toByteArray()) }.getOrNull()
                if (tag == null) {
                    error = "Couldn’t verify biometrics. Use your passcode."
                } else if (!unlocking) {
                    save(prefs.edit().putString("biometric", Base64.encodeToString(tag, Base64.NO_WRAP)))
                } else if (MessageDigest.isEqual(tag, Base64.decode(prefs.getString("biometric", ""), Base64.NO_WRAP))) {
                    if (unlock()) onUnlock?.invoke()
                } else {
                    error = "Biometrics changed. Use your passcode."
                }
            }

            override fun onAuthenticationError(code: Int, message: CharSequence) {
                if (prompt !== request) return
                prompt = null
                if (code !in listOf(BiometricPrompt.ERROR_NEGATIVE_BUTTON, BiometricPrompt.ERROR_USER_CANCELED,
                        BiometricPrompt.ERROR_CANCELED)) error = message.toString()
            }
        })
        prompt = request
        request.authenticate(BiometricPrompt.PromptInfo.Builder()
            .setTitle(if (unlocking) "Unlock Alumni Rethink" else "Enable biometric unlock")
            .setAllowedAuthenticators(BIOMETRIC_STRONG)
            .setNegativeButtonText(if (unlocking) "Use passcode" else "Cancel")
            .build(), BiometricPrompt.CryptoObject(operation))
    }
}

private enum class Action(val title: String) {
    Create("Set passcode"), Change("Change passcode"), Remove("Turn off passcode"), Unlock("Unlock")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun LockSettings(screen: Screen, modifier: Modifier) {
    val lock = (LocalContext.current as MainActivity).appLock
    val haptics = LocalHapticFeedback.current
    var action by remember { mutableStateOf<Action?>(null) }
    fun begin(value: Action) {
        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
        action = value
    }
    val colors = MaterialTheme.colorScheme
    Column(modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp)) {
        Icon(Icons.Default.Lock, null, Modifier.padding(top = 20.dp).background(colors.tertiaryContainer, CircleShape)
            .padding(20.dp).size(40.dp), tint = colors.onTertiaryContainer)
        Text(screen.headline.orEmpty(), style = MaterialTheme.typography.headlineSmall, textAlign = TextAlign.Center)
        Text(if (lock.enabled) "Your passcode is required each time you return to the app." else screen.copy.orEmpty(),
            textAlign = TextAlign.Center, color = colors.onSurfaceVariant, modifier = Modifier.widthIn(max = 420.dp))
        Card(Modifier.widthIn(max = 480.dp).fillMaxWidth().padding(top = 12.dp)) {
            ListItem(
                colors = ListItemDefaults.colors(containerColor = colors.surfaceContainer),
                leadingContent = { Icon(Icons.Default.Fingerprint, null, tint = colors.primary) },
                headlineContent = { Text("Biometric unlock") },
                supportingContent = { Text(when {
                    !lock.enabled -> "Set a passcode first to use face or fingerprint unlock."
                    !lock.available -> "Set up supported biometrics in device settings."
                    else -> "You can always use your passcode."
                }) },
                trailingContent = {
                    Switch(checked = lock.biometrics, enabled = lock.enabled && (lock.available || lock.biometrics),
                        modifier = Modifier.semantics { contentDescription = "Biometric unlock" },
                        onCheckedChange = {
                            haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                            if (it) lock.authenticate() else lock.disableBiometrics()
                        })
                }
            )
        }
        if (lock.enabled) {
            TextButton(onClick = { begin(Action.Change) }) { Text(Action.Change.title) }
            TextButton(onClick = { begin(Action.Remove) }) { Text(Action.Remove.title, color = colors.error) }
        }
        Spacer(Modifier.weight(1f))
        Button(onClick = {
            if (lock.enabled) {
                haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                lock.background()
            } else begin(Action.Create)
        },
            Modifier.widthIn(max = 480.dp).fillMaxWidth().height(54.dp)) {
            Text(if (lock.enabled) "Lock now" else "Turn on passcode", style = MaterialTheme.typography.titleMedium)
        }
    }
    action?.let { mode ->
        ModalBottomSheet(onDismissRequest = { action = null }, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
            Text(mode.title, Modifier.align(Alignment.CenterHorizontally), style = MaterialTheme.typography.titleMedium)
            PasscodePad(lock, Modifier.fillMaxWidth(), mode) { action = null }
        }
    }
}

@Composable
internal fun UnlockPad(lock: AppLock, modifier: Modifier, done: () -> Unit) =
    PasscodePad(lock, modifier, if (lock.enabled) Action.Unlock else Action.Create, done)

@Composable
private fun PasscodePad(lock: AppLock, modifier: Modifier, action: Action, done: () -> Unit) {
    var digits by remember { mutableStateOf("") }
    var verified by remember { mutableStateOf(false) }
    var first by remember { mutableStateOf<String?>(null) }
    val creating = action == Action.Create || (action == Action.Change && verified)
    val useBio = action == Action.Unlock && lock.biometrics
    val haptics = LocalHapticFeedback.current
    fun enter(key: Int) {
        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        if (key == 12) { digits = digits.dropLast(1); return }
        if (key == 10) { lock.authenticate(done); return }
        digits += (key % 11).toString()
        if (digits.length < 4) return
        val pin = digits
        digits = ""
        if (creating) {
            when {
                first == null -> first = pin
                first != pin -> {
                    first = null
                    lock.error = "Passcodes didn’t match. Choose a passcode again."
                }
                lock.setPIN(pin) -> done()
            }
        } else if (lock.verify(pin)) {
            if (action == Action.Change) verified = true
            else if (action != Action.Remove || lock.clear()) done()
        }
    }

    val colors = MaterialTheme.colorScheme
    Column(modifier.verticalScroll(rememberScrollState()).padding(vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(18.dp, Alignment.CenterVertically)) {
        Icon(Icons.Default.Lock, null, Modifier.size(44.dp), tint = colors.primary)
        Text(when {
            creating && first != null -> "Confirm your passcode"
            creating -> "Choose a four-digit passcode"
            action == Action.Unlock -> "Enter your passcode"
            else -> "Enter your current passcode"
        }, style = MaterialTheme.typography.headlineSmall, textAlign = TextAlign.Center)
        Row(Modifier.padding(bottom = 16.dp).semantics { contentDescription = "${digits.length} of 4 digits" },
            horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            repeat(4) { index ->
                Box(Modifier.size(16.dp).border(2.dp, colors.primary, CircleShape)
                    .then(if (index < digits.length) Modifier.background(colors.primary, CircleShape) else Modifier))
            }
        }
        repeat(4) { row ->
            Row(Modifier.widthIn(max = 350.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                for (key in row * 3 + 1..row * 3 + 3) {
                    if (key == 10 && !useBio) Spacer(Modifier.size(74.dp))
                    else FilledTonalButton(onClick = { enter(key) }, Modifier.size(74.dp), contentPadding = PaddingValues(0.dp)) {
                        when (key) {
                            10 -> Icon(Icons.Default.Fingerprint, "Unlock with biometrics", Modifier.size(34.dp))
                            12 -> Icon(Icons.AutoMirrored.Filled.Backspace, "Delete digit")
                            else -> Text((key % 11).toString(), style = MaterialTheme.typography.headlineMedium)
                        }
                    }
                }
            }
        }
        if (useBio) TextButton(onClick = { enter(10) }) { Text("Unlock with biometrics") }
    }
}
