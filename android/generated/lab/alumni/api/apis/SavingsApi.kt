package lab.alumni.api.apis

import lab.alumni.api.infrastructure.CollectionFormats.*
import retrofit2.http.*
import retrofit2.Response
import okhttp3.RequestBody
import com.google.gson.annotations.SerializedName

import lab.alumni.api.models.Envelope
import lab.alumni.api.models.ListAlumniOffersResponse
import lab.alumni.api.models.ListCampusOffersResponse
import lab.alumni.api.models.ListCouponsResponse
import lab.alumni.api.models.RedeemCoupon

interface SavingsApi {
    /**
     * GET app/savings/coupons/id
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param id 
     * @return [Envelope]
     */
    @GET("app/savings/coupons/id")
    suspend fun getCoupon(@Query("id") id: kotlin.String): Response<Envelope>

    /**
     * GET app/alumni-offers
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [ListAlumniOffersResponse]
     */
    @GET("app/alumni-offers")
    suspend fun listAlumniOffers(): Response<ListAlumniOffersResponse>

    /**
     * GET app/campus-offers
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [ListCampusOffersResponse]
     */
    @GET("app/campus-offers")
    suspend fun listCampusOffers(): Response<ListCampusOffersResponse>

    /**
     * GET app/savings/coupons
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @return [ListCouponsResponse]
     */
    @GET("app/savings/coupons")
    suspend fun listCoupons(): Response<ListCouponsResponse>

    /**
     * POST app/savings/coupons/redeem
     * 
     * 
     * Responses:
     *  - 200: Check meta.code for success (200).
     *  - 0: API error
     *
     * @param redeemCoupon 
     * @return [Envelope]
     */
    @POST("app/savings/coupons/redeem")
    suspend fun redeemCoupon(@Body redeemCoupon: RedeemCoupon): Response<Envelope>

}
