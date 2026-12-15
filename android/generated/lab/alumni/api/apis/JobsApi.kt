package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.Envelope
import lab.alumni.api.models.GetJobResponse
import lab.alumni.api.models.ListJobsResponse

interface JobsApi {
    /**
     * GET app/jobs/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [GetJobResponse]
     */
    @GET("app/jobs/id")
    suspend fun getJob(@Query("id") id: kotlin.String): Response<GetJobResponse>

    /**
     * GET app/jobs
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param page  (optional)
     * @param limit  (optional)
     * @return [ListJobsResponse]
     */
    @GET("app/jobs")
    suspend fun listJobs(@Query("page") page: kotlin.Int? = null, @Query("limit") limit: kotlin.Int? = null): Response<ListJobsResponse>

}
