package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.CreateBooking
import lab.alumni.api.models.Envelope
import lab.alumni.api.models.FacilityStatusResponse
import lab.alumni.api.models.ListBookingsResponse
import lab.alumni.api.models.ListFacilitiesResponse
import lab.alumni.api.models.ListFacilityTypesResponse
import lab.alumni.api.models.ListTimeslotsResponse

interface FacilitiesApi {
    /**
     * POST app/fbs/bookings/id/cancel
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [Envelope]
     */
    @POST("app/fbs/bookings/id/cancel")
    suspend fun cancelBooking(@Query("id") id: kotlin.String): Response<Envelope>

    /**
     * POST app/fbs/bookings
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param createBooking 
     * @return [Envelope]
     */
    @POST("app/fbs/bookings")
    suspend fun createBooking(@Body createBooking: CreateBooking): Response<Envelope>

    /**
     * GET app/fbs/status
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [FacilityStatusResponse]
     */
    @GET("app/fbs/status")
    suspend fun facilityStatus(): Response<FacilityStatusResponse>

    /**
     * GET app/fbs/bookings
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param startDate 
     * @param endDate 
     * @return [ListBookingsResponse]
     */
    @GET("app/fbs/bookings")
    suspend fun listBookings(@Query("start_date") startDate: kotlin.String, @Query("end_date") endDate: kotlin.String): Response<ListBookingsResponse>

    /**
     * GET app/fbs/facilities
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param facilityTypeId 
     * @return [ListFacilitiesResponse]
     */
    @GET("app/fbs/facilities")
    suspend fun listFacilities(@Query("facility_type_id") facilityTypeId: kotlin.String): Response<ListFacilitiesResponse>

    /**
     * GET app/fbs/facility-types
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [ListFacilityTypesResponse]
     */
    @GET("app/fbs/facility-types")
    suspend fun listFacilityTypes(): Response<ListFacilityTypesResponse>

    /**
     * GET app/fbs/facility-timeslots
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param facilityId 
     * @param startDate 
     * @param endDate 
     * @return [ListTimeslotsResponse]
     */
    @GET("app/fbs/facility-timeslots")
    suspend fun listTimeslots(@Query("facility_id") facilityId: kotlin.String, @Query("start_date") startDate: kotlin.String, @Query("end_date") endDate: kotlin.String): Response<ListTimeslotsResponse>

}
