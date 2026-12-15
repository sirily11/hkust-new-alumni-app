package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.Envelope
import lab.alumni.api.models.GetAssetResponse
import lab.alumni.api.models.GetNewsResponse
import lab.alumni.api.models.GetPrivacyResponse
import lab.alumni.api.models.ListHighlightsResponse
import lab.alumni.api.models.ListNewsResponse
import lab.alumni.api.models.ListOnboardingResponse
import lab.alumni.api.models.ListTransitResponse

interface DiscoveryApi {
    /**
     * GET app/assets/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param assetId 
     * @return [GetAssetResponse]
     */
    @GET("app/assets/id")
    suspend fun getAsset(@Query("asset_id") assetId: kotlin.String): Response<GetAssetResponse>

    /**
     * GET app/news/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [GetNewsResponse]
     */
    @GET("app/news/id")
    suspend fun getNews(@Query("id") id: kotlin.String): Response<GetNewsResponse>

    /**
     * GET app/static/privacy
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [GetPrivacyResponse]
     */
    @GET("app/static/privacy")
    suspend fun getPrivacy(): Response<GetPrivacyResponse>

    /**
     * GET app/highlights
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param location 
     * @return [ListHighlightsResponse]
     */
    @GET("app/highlights")
    suspend fun listHighlights(@Query("location") location: kotlin.String): Response<ListHighlightsResponse>

    /**
     * GET app/news
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param page  (optional)
     * @param limit  (optional)
     * @return [ListNewsResponse]
     */
    @GET("app/news")
    suspend fun listNews(@Query("page") page: kotlin.Int? = null, @Query("limit") limit: kotlin.Int? = null): Response<ListNewsResponse>

    /**
     * GET app/onboarding-screens
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param page  (optional)
     * @param limit  (optional)
     * @return [ListOnboardingResponse]
     */
    @GET("app/onboarding-screens")
    suspend fun listOnboarding(@Query("page") page: kotlin.Int? = null, @Query("limit") limit: kotlin.Int? = null): Response<ListOnboardingResponse>

    /**
     * GET app/transit-schedules
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [ListTransitResponse]
     */
    @GET("app/transit-schedules")
    suspend fun listTransit(): Response<ListTransitResponse>

}
