package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.Envelope
import lab.alumni.api.models.GetHomeResponse
import lab.alumni.api.models.SupportedVersionsResponse
import lab.alumni.api.models.SystemStatusResponse

interface SettingsApi {
    /**
     * GET app/settings/home-screen
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [GetHomeResponse]
     */
    @GET("app/settings/home-screen")
    suspend fun getHome(): Response<GetHomeResponse>

    /**
     * GET app/settings/supported-versions
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [SupportedVersionsResponse]
     */
    @GET("app/settings/supported-versions")
    suspend fun supportedVersions(): Response<SupportedVersionsResponse>

    /**
     * GET app/settings/system-status
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [SystemStatusResponse]
     */
    @GET("app/settings/system-status")
    suspend fun systemStatus(): Response<SystemStatusResponse>

}
