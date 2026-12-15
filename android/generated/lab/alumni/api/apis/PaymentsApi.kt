package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.Envelope
import lab.alumni.api.models.GetTransactionResponse
import lab.alumni.api.models.RetryPaymentResponse

interface PaymentsApi {
    /**
     * GET app/transactions/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [GetTransactionResponse]
     */
    @GET("app/transactions/id")
    suspend fun getTransaction(@Query("id") id: kotlin.String): Response<GetTransactionResponse>

    /**
     * GET app/payment-methods
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [Envelope]
     */
    @GET("app/payment-methods")
    suspend fun listPaymentMethods(): Response<Envelope>

    /**
     * POST app/transactions/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [RetryPaymentResponse]
     */
    @POST("app/transactions/id")
    suspend fun retryPayment(@Query("id") id: kotlin.String): Response<RetryPaymentResponse>

    /**
     * POST app/transactions/id/status
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [Envelope]
     */
    @POST("app/transactions/id/status")
    suspend fun verifyPayment(@Query("id") id: kotlin.String): Response<Envelope>

}
