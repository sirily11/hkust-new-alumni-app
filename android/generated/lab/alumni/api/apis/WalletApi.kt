package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.WalletCredential
import lab.alumni.api.models.WalletError
import lab.alumni.api.models.WalletOverview
import lab.alumni.api.models.WalletProvision
import lab.alumni.api.models.WalletResult
import lab.alumni.api.models.WalletSelection

interface WalletApi {
    /**
     * POST app/users/me/wallet/contactless
     * 
     * 
     * Responses:
     *  - 200: Success
     *  - 0: Invalid request, unauthorized, ineligible, conflict or provider unavailable
     *
     * @param walletProvision 
     * @return [WalletResult]
     */
    @POST("app/users/me/wallet/contactless")
    suspend fun beginContactless(@Body walletProvision: WalletProvision): Response<WalletResult>

    /**
     * GET app/users/me/wallet
     * 
     * 
     * Responses:
     *  - 200: Success
     *  - 0: Invalid request, unauthorized, ineligible, conflict or provider unavailable
     *
     * @return [WalletOverview]
     */
    @GET("app/users/me/wallet")
    suspend fun getWallet(): Response<WalletOverview>

    /**
     * POST app/users/me/wallet/apple
     * 
     * 
     * Responses:
     *  - 200: Success
     *  - 0: Invalid request, unauthorized, ineligible, conflict or provider unavailable
     *
     * @param walletSelection 
     * @return [WalletResult]
     */
    @POST("app/users/me/wallet/apple")
    suspend fun issueApple(@Body walletSelection: WalletSelection): Response<WalletResult>

    /**
     * POST app/users/me/wallet/google
     * 
     * 
     * Responses:
     *  - 200: Success
     *  - 0: Invalid request, unauthorized, ineligible, conflict or provider unavailable
     *
     * @param walletSelection 
     * @return [WalletResult]
     */
    @POST("app/users/me/wallet/google")
    suspend fun issueGoogle(@Body walletSelection: WalletSelection): Response<WalletResult>

    /**
     * POST app/users/me/wallet/{id}/replace
     * 
     * 
     * Responses:
     *  - 200: Success
     *  - 0: Invalid request, unauthorized, ineligible, conflict or provider unavailable
     *
     * @param id 
     * @return [WalletResult]
     */
    @POST("app/users/me/wallet/{id}/replace")
    suspend fun replaceWallet(@Path("id") id: kotlin.String): Response<WalletResult>

    /**
     * POST app/users/me/wallet/{id}/revoke
     * 
     * 
     * Responses:
     *  - 200: Success
     *  - 0: Invalid request, unauthorized, ineligible, conflict or provider unavailable
     *
     * @param id 
     * @return [WalletCredential]
     */
    @POST("app/users/me/wallet/{id}/revoke")
    suspend fun revokeWallet(@Path("id") id: kotlin.String): Response<WalletCredential>

}
