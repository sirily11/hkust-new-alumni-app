package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.Envelope
import lab.alumni.api.models.GetSubscriptionResponse
import lab.alumni.api.models.ListSubscriptionsResponse
import lab.alumni.api.models.Subscribe
import lab.alumni.api.models.SubscribeResponse
import lab.alumni.api.models.VerifyInvoice

interface SubscriptionsApi {
    /**
     * GET app/subscriptions/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [GetSubscriptionResponse]
     */
    @GET("app/subscriptions/id")
    suspend fun getSubscription(@Query("id") id: kotlin.String): Response<GetSubscriptionResponse>

    /**
     * GET app/subscriptions
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param type 
     * @return [ListSubscriptionsResponse]
     */
    @GET("app/subscriptions")
    suspend fun listSubscriptions(@Query("type") type: kotlin.String): Response<ListSubscriptionsResponse>

    /**
     * POST app/subscriptions/subscribe
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param subscribe 
     * @return [SubscribeResponse]
     */
    @POST("app/subscriptions/subscribe")
    suspend fun subscribe(@Body subscribe: Subscribe): Response<SubscribeResponse>

    /**
     * GET app/subscriptions/payment-methods
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [Envelope]
     */
    @GET("app/subscriptions/payment-methods")
    suspend fun subscriptionPaymentMethods(): Response<Envelope>

    /**
     * POST app/subscriptions/verify
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param verifyInvoice 
     * @return [Envelope]
     */
    @POST("app/subscriptions/verify")
    suspend fun verifyInvoice(@Body verifyInvoice: VerifyInvoice): Response<Envelope>

}
