package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.Envelope
import lab.alumni.api.models.ListParkingResponse
import lab.alumni.api.models.ParkingRequest

interface ParkingApi {
    /**
     * GET app/parking-privileges
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [ListParkingResponse]
     */
    @GET("app/parking-privileges")
    suspend fun listParking(): Response<ListParkingResponse>

    /**
     * POST app/parking-privileges
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param parkingRequest 
     * @return [Envelope]
     */
    @POST("app/parking-privileges")
    suspend fun useParking(@Body parkingRequest: ParkingRequest): Response<Envelope>

}
