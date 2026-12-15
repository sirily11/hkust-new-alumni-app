package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.CASLogin
import lab.alumni.api.models.Envelope
import lab.alumni.api.models.ExchangeCASResponse
import lab.alumni.api.models.GetLoginURLResponse
import lab.alumni.api.models.LoginResponse
import lab.alumni.api.models.PasswordLogin

interface AuthApi {
    /**
     * POST app/auth/legacy-cas/auth
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param caSLogin 
     * @return [ExchangeCASResponse]
     */
    @POST("app/auth/legacy-cas/auth")
    suspend fun exchangeCAS(@Body caSLogin: CASLogin): Response<ExchangeCASResponse>

    /**
     * GET app/auth/legacy-cas/url
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [GetLoginURLResponse]
     */
    @GET("app/auth/legacy-cas/url")
    suspend fun getLoginURL(): Response<GetLoginURLResponse>

    /**
     * POST app/auth/login
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param passwordLogin 
     * @return [LoginResponse]
     */
    @POST("app/auth/login")
    suspend fun login(@Body passwordLogin: PasswordLogin): Response<LoginResponse>

    /**
     * POST app/auth/logout
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [Envelope]
     */
    @POST("app/auth/logout")
    suspend fun logout(): Response<Envelope>

}
