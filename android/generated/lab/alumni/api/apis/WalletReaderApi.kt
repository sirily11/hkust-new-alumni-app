package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.WalletDecision
import lab.alumni.api.models.WalletError
import lab.alumni.api.models.WalletEvent
import lab.alumni.api.models.WalletReceipt
import lab.alumni.api.models.WalletScan

interface WalletReaderApi {
    /**
     * POST access/wallet/events
     * 
     * 
     * Responses:
     *  - 200: Success
     *  - 0: Invalid request, unauthorized, ineligible, conflict or provider unavailable
     *
     * @param walletEvent 
     * @return [WalletReceipt]
     */
    @POST("access/wallet/events")
    suspend fun recordWalletEvent(@Body walletEvent: WalletEvent): Response<WalletReceipt>

    /**
     * POST access/wallet/validate
     * 
     * 
     * Responses:
     *  - 200: Success
     *  - 0: Invalid request, unauthorized, ineligible, conflict or provider unavailable
     *
     * @param walletScan 
     * @return [WalletDecision]
     */
    @POST("access/wallet/validate")
    suspend fun validateWallet(@Body walletScan: WalletScan): Response<WalletDecision>

}
