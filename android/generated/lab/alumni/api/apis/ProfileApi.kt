package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.Device
import lab.alumni.api.models.EditProfile
import lab.alumni.api.models.Envelope
import lab.alumni.api.models.GetCardCodeResponse
import lab.alumni.api.models.GetProfileResponse
import lab.alumni.api.models.ListCardsResponse
import lab.alumni.api.models.ListCountriesResponse
import lab.alumni.api.models.ProfilePhoto
import lab.alumni.api.models.UpdateEmail

interface ProfileApi {
    /**
     * PATCH app/users/me
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param editProfile 
     * @return [Envelope]
     */
    @PATCH("app/users/me")
    suspend fun editProfile(@Body editProfile: EditProfile): Response<Envelope>

    /**
     * GET app/users/me/qrcode
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [GetCardCodeResponse]
     */
    @GET("app/users/me/qrcode")
    suspend fun getCardCode(): Response<GetCardCodeResponse>

    /**
     * GET app/users/me
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param photo  (optional)
     * @return [GetProfileResponse]
     */
    @GET("app/users/me")
    suspend fun getProfile(@Query("photo") photo: kotlin.Boolean? = null): Response<GetProfileResponse>

    /**
     * GET app/users/me/ecards
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [ListCardsResponse]
     */
    @GET("app/users/me/ecards")
    suspend fun listCards(): Response<ListCardsResponse>

    /**
     * GET app/sis/countries
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [ListCountriesResponse]
     */
    @GET("app/sis/countries")
    suspend fun listCountries(): Response<ListCountriesResponse>

    /**
     * PATCH app/users/me/preferred-email
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param updateEmail 
     * @return [Envelope]
     */
    @PATCH("app/users/me/preferred-email")
    suspend fun updateEmail(@Body updateEmail: UpdateEmail): Response<Envelope>

    /**
     * PUT app/users/me/photo
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param profilePhoto 
     * @return [Envelope]
     */
    @PUT("app/users/me/photo")
    suspend fun updatePhoto(@Body profilePhoto: ProfilePhoto): Response<Envelope>

    /**
     * PUT app/users/me/push-token
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param device 
     * @return [Envelope]
     */
    @PUT("app/users/me/push-token")
    suspend fun updatePushToken(@Body device: Device): Response<Envelope>

}
