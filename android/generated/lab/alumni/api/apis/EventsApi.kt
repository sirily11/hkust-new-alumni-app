package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.ChangePayment
import lab.alumni.api.models.ChangePaymentResponse
import lab.alumni.api.models.Envelope
import lab.alumni.api.models.EventPaymentMethodsResponse
import lab.alumni.api.models.EventPricesResponse
import lab.alumni.api.models.GetEventResponse
import lab.alumni.api.models.JoinEvent
import lab.alumni.api.models.JoinEventResponse
import lab.alumni.api.models.ListEventsResponse

interface EventsApi {
    /**
     * PATCH app/event-registrations/cancel/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [Envelope]
     */
    @PATCH("app/event-registrations/cancel/id")
    suspend fun cancelRegistration(@Query("id") id: kotlin.String): Response<Envelope>

    /**
     * PATCH app/event-registrations/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @param changePayment 
     * @return [ChangePaymentResponse]
     */
    @PATCH("app/event-registrations/id")
    suspend fun changePayment(@Query("id") id: kotlin.String, @Body changePayment: ChangePayment): Response<ChangePaymentResponse>

    /**
     * GET app/events/payment-methods
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [EventPaymentMethodsResponse]
     */
    @GET("app/events/payment-methods")
    suspend fun eventPaymentMethods(): Response<EventPaymentMethodsResponse>

    /**
     * GET app/event-price-groups
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param eventId 
     * @return [EventPricesResponse]
     */
    @GET("app/event-price-groups")
    suspend fun eventPrices(@Query("event_id") eventId: kotlin.String): Response<EventPricesResponse>

    /**
     * GET app/events/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @param userId  (optional)
     * @return [GetEventResponse]
     */
    @GET("app/events/id")
    suspend fun getEvent(@Query("id") id: kotlin.String, @Query("user_id") userId: kotlin.String? = null): Response<GetEventResponse>

    /**
     * POST app/events/join/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @param joinEvent 
     * @return [JoinEventResponse]
     */
    @POST("app/events/join/id")
    suspend fun joinEvent(@Query("id") id: kotlin.String, @Body joinEvent: JoinEvent): Response<JoinEventResponse>

    /**
     * GET app/events
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param userId  (optional)
     * @param page  (optional)
     * @param limit  (optional)
     * @return [ListEventsResponse]
     */
    @GET("app/events")
    suspend fun listEvents(@Query("user_id") userId: kotlin.String? = null, @Query("page") page: kotlin.Int? = null, @Query("limit") limit: kotlin.Int? = null): Response<ListEventsResponse>

}
