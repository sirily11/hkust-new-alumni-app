package lab.alumni

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun EventCheckout(screen: Screen, order: Screen, modifier: Modifier, go: (Int) -> Unit) {
    val colors = MaterialTheme.colorScheme
    val type = MaterialTheme.typography
    val pass = screen.id == 12
    val membership = screen.next == 14
    val preview = BuildConfig.DEBUG && (LocalContext.current as? MainActivity)?.intent
        ?.getBooleanExtra("previewPayment", false) == true
    var review by rememberSaveable { mutableStateOf(preview) }
    val haptics = LocalHapticFeedback.current
    val title = if (membership) screen.copy else order.headline
    Box(modifier.fillMaxSize().background(colors.surfaceContainerLow), contentAlignment = Alignment.TopCenter) {
        Column(Modifier.widthIn(max = 500.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(20.dp),
            Arrangement.spacedBy(16.dp), Alignment.CenterHorizontally) {
            if (pass) {
                Icon(Icons.Default.CheckCircle, null, Modifier.background(Color(0xffdcf7ec), CircleShape)
                    .padding(12.dp).size(48.dp), tint = Color(0xff007952))
                Text(screen.headline.orEmpty(), style = type.headlineMedium, fontWeight = FontWeight.Bold)
                Text(screen.copy.orEmpty(), color = colors.onSurfaceVariant)
            }
            Surface(shape = RoundedCornerShape(24.dp), color = colors.surface) {
                Column(Modifier.fillMaxWidth()) {
                    if (!membership) Artwork("event-mixer.png", Modifier.fillMaxWidth()
                        .height(if (pass) 144.dp else 112.dp), crop = true, alignment = Alignment.BottomCenter)
                    Column(Modifier.padding(20.dp), Arrangement.spacedBy(14.dp)) {
                        Text(title.orEmpty(), style = type.titleLarge, fontWeight = FontWeight.Bold)
                        if (!membership) {
                            Text(order.copy.orEmpty(), style = type.bodyMedium, color = colors.onSurfaceVariant)
                        }
                        HorizontalDivider()
                        if (pass) {
                            screen.rows.orEmpty().drop(1).forEachIndexed { i, row ->
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                                    Icon(if (i == 0) Icons.Default.Place else Icons.Default.ConfirmationNumber, null,
                                        tint = colors.primary)
                                    Column {
                                        Text(row.label, style = type.titleMedium)
                                        Text(row.detail.orEmpty(), style = type.bodyMedium, color = colors.onSurfaceVariant)
                                    }
                                }
                            }
                        } else {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(if (membership) "Annual fee" else order.rows!!.first().label, Modifier.weight(1f))
                                Text(screen.headline.orEmpty(), style = type.titleLarge, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
            if (!pass) {
                if (!membership) {
                    Button({
                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        review = true
                    }, Modifier.fillMaxWidth().heightIn(min = 56.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = colors.onSurface, contentColor = colors.surface)) {
                        Text("Pay with Google Pay", style = type.titleMedium)
                    }
                    Text("or", color = colors.onSurfaceVariant)
                }
                OutlinedButton({ go(requireNotNull(screen.next)) }, Modifier.fillMaxWidth().heightIn(min = 54.dp)) {
                    Icon(Icons.Default.CreditCard, null)
                    Spacer(Modifier.width(10.dp))
                    Text("Pay with Visa •••• 4242")
                }
                Text("Payment preview only. No charge will be made.", style = type.bodySmall,
                    color = colors.onSurfaceVariant, textAlign = TextAlign.Center)
            }
        }
    }
    if (review && !pass && !membership) {
        ModalBottomSheet(onDismissRequest = { review = false }) {
            Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 24.dp),
                Arrangement.spacedBy(18.dp)) {
                Text("Google Pay", style = type.headlineSmall, fontWeight = FontWeight.Bold)
                Text("HKUST Alumni · " + title)
                HorizontalDivider()
                Text("Visa ending in 4242", style = type.titleMedium)
                Text("Total  " + screen.headline, style = type.headlineSmall)
                Text("This is a demo. Your card won’t be charged.", style = type.bodyMedium)
                Button({ review = false; go(requireNotNull(screen.next)) }, Modifier.fillMaxWidth().heightIn(min = 52.dp)) {
                    Text("Confirm demo payment")
                }
                TextButton({ review = false }, Modifier.fillMaxWidth()) { Text("Cancel") }
            }
        }
    }
}
