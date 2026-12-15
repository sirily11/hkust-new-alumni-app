package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.ChangePushPreference
import lab.alumni.api.models.Envelope
import lab.alumni.api.models.GetNotificationResponse
import lab.alumni.api.models.GetPushSettingsResponse
import lab.alumni.api.models.ListNotificationsResponse
import lab.alumni.api.models.ListPopupsResponse

interface NotificationsApi {
    /**
     * PATCH app/push-notification-settings/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @param changePushPreference 
     * @return [Envelope]
     */
    @PATCH("app/push-notification-settings/id")
    suspend fun changePushSetting(@Query("id") id: kotlin.String, @Body changePushPreference: ChangePushPreference): Response<Envelope>

    /**
     * GET app/notifications/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [GetNotificationResponse]
     */
    @GET("app/notifications/id")
    suspend fun getNotification(@Query("id") id: kotlin.String): Response<GetNotificationResponse>

    /**
     * GET app/push-notification-settings
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [GetPushSettingsResponse]
     */
    @GET("app/push-notification-settings")
    suspend fun getPushSettings(): Response<GetPushSettingsResponse>

    /**
     * GET app/notifications
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param status 
     * @param type 
     * @return [ListNotificationsResponse]
     */
    @GET("app/notifications")
    suspend fun listNotifications(@Query("status") status: kotlin.String, @Query("type") type: kotlin.String): Response<ListNotificationsResponse>

    /**
     * GET app/pop-ups
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [ListPopupsResponse]
     */
    @GET("app/pop-ups")
    suspend fun listPopups(): Response<ListPopupsResponse>

    /**
     * POST app/notifications/id/read
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [Envelope]
     */
    @POST("app/notifications/id/read")
    suspend fun readNotification(@Query("id") id: kotlin.String): Response<Envelope>

    /**
     * POST app/pop-ups/id/read
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [Envelope]
     */
    @POST("app/pop-ups/id/read")
    suspend fun readPopup(@Query("id") id: kotlin.String): Response<Envelope>

}
