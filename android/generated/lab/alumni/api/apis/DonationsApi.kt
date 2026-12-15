package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.Envelope

interface DonationsApi {
    /**
     * GET app/donation-projects/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @param lang 
     * @return [Envelope]
     */
    @GET("app/donation-projects/id")
    suspend fun getProject(@Query("id") id: kotlin.String, @Query("lang") lang: kotlin.String): Response<Envelope>

    /**
     * GET app/donation-projects
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [Envelope]
     */
    @GET("app/donation-projects")
    suspend fun listProjects(): Response<Envelope>

    /**
     * GET app/donation-projects/id/html
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @param lang 
     * @return [Envelope]
     */
    @GET("app/donation-projects/id/html")
    suspend fun projectHTML(@Query("id") id: kotlin.String, @Query("lang") lang: kotlin.String): Response<Envelope>

}
