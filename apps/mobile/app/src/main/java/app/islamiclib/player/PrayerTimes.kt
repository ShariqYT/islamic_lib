package app.islamiclib.player

import android.content.Context
import java.util.Calendar
import java.util.TimeZone
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

/**
 * Prayer-time astronomy ported from the `adhan` JavaScript library (the same
 * library the desktop app and the website use), so Android times match the
 * other IslamicLib apps minute-for-minute. Includes the 11 calculation
 * methods, Hanafi/Standard Asr, high-latitude night-portion rules (1/7 of
 * the night above 48°, like the desktop wrapper), the Moonsighting
 * Committee special cases, Qibla bearing/distance, and a tabular
 * (arithmetical) Hijri conversion for the calendar tab.
 *
 * All instants are epoch milliseconds; the calendar date is taken in the
 * device-local timezone, exactly like `new PrayerTimes(coords, date, params)`
 * on desktop.
 */
object PrayerMath {
    fun d2r(d: Double): Double = d * PI / 180.0
    fun r2d(r: Double): Double = r * 180.0 / PI
    fun normalizeToScale(num: Double, max: Double): Double = num - max * floor(num / max)
    fun unwindAngle(angle: Double): Double = normalizeToScale(angle, 360.0)
    fun quadrantShiftAngle(angle: Double): Double =
        if (angle >= -180.0 && angle <= 180.0) angle else angle - 360.0 * jsRound(angle / 360.0)

    /** JavaScript Math.round (half up), unlike kotlin.math.round (ties-to-even). */
    fun jsRound(x: Double): Double = floor(x + 0.5)
}

private object Astronomical {
    fun meanSolarLongitude(t: Double): Double =
        PrayerMath.unwindAngle(280.4664567 + 36000.76983 * t + 0.0003032 * t.pow(2))

    fun meanLunarLongitude(t: Double): Double =
        PrayerMath.unwindAngle(218.3165 + 481267.8813 * t)

    fun ascendingLunarNodeLongitude(t: Double): Double =
        PrayerMath.unwindAngle(125.04452 - 1934.136261 * t + 0.0020708 * t.pow(2) + t.pow(3) / 450000.0)

    fun meanSolarAnomaly(t: Double): Double =
        PrayerMath.unwindAngle(357.52911 + 35999.05029 * t - 0.0001537 * t.pow(2))

    fun solarEquationOfTheCenter(t: Double, meanAnomaly: Double): Double {
        val mRad = PrayerMath.d2r(meanAnomaly)
        val term1 = (1.914602 - 0.004817 * t - 0.000014 * t.pow(2)) * sin(mRad)
        val term2 = (0.019993 - 0.000101 * t) * sin(2 * mRad)
        val term3 = 0.000289 * sin(3 * mRad)
        return term1 + term2 + term3
    }

    fun apparentSolarLongitude(t: Double, meanLongitude: Double): Double {
        val longitude = meanLongitude + solarEquationOfTheCenter(t, meanSolarAnomaly(t))
        val omega = 125.04 - 1934.136 * t
        val lambda = longitude - 0.00569 - 0.00478 * sin(PrayerMath.d2r(omega))
        return PrayerMath.unwindAngle(lambda)
    }

    fun meanObliquityOfTheEcliptic(t: Double): Double =
        23.439291 - 0.013004167 * t - 0.0000001639 * t.pow(2) + 0.0000005036 * t.pow(3)

    fun apparentObliquityOfTheEcliptic(t: Double, meanObliquity: Double): Double {
        val o = 125.04 - 1934.136 * t
        return meanObliquity + 0.00256 * cos(PrayerMath.d2r(o))
    }

    fun meanSiderealTime(t: Double): Double {
        val jd = t * 36525.0 + 2451545.0
        val theta = 280.46061837 + 360.98564736629 * (jd - 2451545.0) +
            0.000387933 * t.pow(2) - t.pow(3) / 38710000.0
        return PrayerMath.unwindAngle(theta)
    }

    fun nutationInLongitude(solarLongitude: Double, lunarLongitude: Double, ascendingNode: Double): Double {
        val term1 = -17.2 / 3600.0 * sin(PrayerMath.d2r(ascendingNode))
        val term2 = 1.32 / 3600.0 * sin(2 * PrayerMath.d2r(solarLongitude))
        val term3 = 0.23 / 3600.0 * sin(2 * PrayerMath.d2r(lunarLongitude))
        val term4 = 0.21 / 3600.0 * sin(2 * PrayerMath.d2r(ascendingNode))
        return term1 - term2 - term3 + term4
    }

    fun nutationInObliquity(solarLongitude: Double, lunarLongitude: Double, ascendingNode: Double): Double {
        val term1 = 9.2 / 3600.0 * cos(PrayerMath.d2r(ascendingNode))
        val term2 = 0.57 / 3600.0 * cos(2 * PrayerMath.d2r(solarLongitude))
        val term3 = 0.1 / 3600.0 * cos(2 * PrayerMath.d2r(lunarLongitude))
        val term4 = 0.09 / 3600.0 * cos(2 * PrayerMath.d2r(ascendingNode))
        return term1 + term2 - term3 + term4
    }

    fun altitudeOfCelestialBody(latitude: Double, declination: Double, localHourAngle: Double): Double {
        val term1 = sin(PrayerMath.d2r(latitude)) * sin(PrayerMath.d2r(declination))
        val term2 = cos(PrayerMath.d2r(latitude)) * cos(PrayerMath.d2r(declination)) *
            cos(PrayerMath.d2r(localHourAngle))
        return PrayerMath.r2d(asin(term1 + term2))
    }

    fun approximateTransit(longitude: Double, siderealTime: Double, rightAscension: Double): Double {
        val lw = -longitude
        val m0 = PrayerMath.normalizeToScale((rightAscension + lw - siderealTime) / 360.0, 1.0)
        val expectedTransit = PrayerMath.normalizeToScale((12.0 - longitude / 15.0) / 24.0, 1.0)
        return when {
            m0 - expectedTransit > 0.5 -> m0 - 1.0
            expectedTransit - m0 > 0.5 -> m0 + 1.0
            else -> m0
        }
    }

    fun correctedTransit(
        approximateTransit: Double, longitude: Double, siderealTime: Double,
        rightAscension: Double, previousRightAscension: Double, nextRightAscension: Double,
    ): Double {
        val lw = -longitude
        val theta = PrayerMath.unwindAngle(siderealTime + 360.985647 * approximateTransit)
        val a = PrayerMath.unwindAngle(
            interpolateAngles(rightAscension, previousRightAscension, nextRightAscension, approximateTransit)
        )
        val h = PrayerMath.quadrantShiftAngle(theta - lw - a)
        val dm = h / -360.0
        return (approximateTransit + dm) * 24.0
    }

    fun correctedHourAngle(
        approximateTransit: Double, angle: Double, latitude: Double, longitude: Double,
        afterTransit: Boolean, siderealTime: Double, rightAscension: Double,
        previousRightAscension: Double, nextRightAscension: Double,
        declination: Double, previousDeclination: Double, nextDeclination: Double,
    ): Double {
        val lw = -longitude
        val term1 = sin(PrayerMath.d2r(angle)) - sin(PrayerMath.d2r(latitude)) * sin(PrayerMath.d2r(declination))
        val term2 = cos(PrayerMath.d2r(latitude)) * cos(PrayerMath.d2r(declination))
        val h0 = PrayerMath.r2d(acos(term1 / term2))
        val m = if (afterTransit) approximateTransit + h0 / 360.0 else approximateTransit - h0 / 360.0
        val theta = PrayerMath.unwindAngle(siderealTime + 360.985647 * m)
        val a = PrayerMath.unwindAngle(interpolateAngles(rightAscension, previousRightAscension, nextRightAscension, m))
        val delta = interpolate(declination, previousDeclination, nextDeclination, m)
        val h = theta - lw - a
        val altitude = altitudeOfCelestialBody(latitude, delta, h)
        val term3 = altitude - angle
        val term4 = 360.0 * cos(PrayerMath.d2r(delta)) * cos(PrayerMath.d2r(latitude)) * sin(PrayerMath.d2r(h))
        val dm = term3 / term4
        return (m + dm) * 24.0
    }

    fun interpolate(y2: Double, y1: Double, y3: Double, n: Double): Double {
        val a = y2 - y1
        val b = y3 - y2
        val c = b - a
        return y2 + n / 2.0 * (a + b + n * c)
    }

    fun interpolateAngles(y2: Double, y1: Double, y3: Double, n: Double): Double {
        val a = PrayerMath.unwindAngle(y2 - y1)
        val b = PrayerMath.unwindAngle(y3 - y2)
        val c = b - a
        return y2 + n / 2.0 * (a + b + n * c)
    }

    fun julianDay(year: Int, month: Int, day: Int, hours: Double = 0.0): Double {
        val y = if (month > 2) year else year - 1
        val m = if (month > 2) month else month + 12
        val d = day + hours / 24.0
        val a = (y / 100.0).toInt()
        val b = (2 - a + (a / 4.0).toInt()).toDouble()
        val i0 = (365.25 * (y + 4716)).toInt()
        val i1 = (30.6001 * (m + 1)).toInt()
        return i0 + i1 + d + b - 1524.5
    }

    fun julianCentury(julianDay: Double): Double = (julianDay - 2451545.0) / 36525.0

    fun isLeapYear(year: Int): Boolean = (year % 4 == 0 && year % 100 != 0) || year % 400 == 0

    fun dayOfYear(year: Int, monthZeroBased: Int, day: Int): Int {
        val feb = if (isLeapYear(year)) 29 else 28
        val months = intArrayOf(31, feb, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)
        var total = day
        for (i in 0 until monthZeroBased) total += months[i]
        return total
    }

    fun daysSinceSolstice(dayOfYear: Int, year: Int, latitude: Double): Double {
        val northernOffset = 10.0
        val southernOffset = if (isLeapYear(year)) 173.0 else 172.0
        val daysInYear = if (isLeapYear(year)) 366.0 else 365.0
        return if (latitude >= 0) {
            val dss = dayOfYear + northernOffset
            if (dss >= daysInYear) dss - daysInYear else dss
        } else {
            val dss = dayOfYear - southernOffset
            if (dss < 0) dss + daysInYear else dss
        }
    }

    private fun seasonAdjustment(dayOfYear: Int, year: Int, latitude: Double, a: Double, b: Double, c: Double, d: Double): Double {
        val dyy = daysSinceSolstice(dayOfYear, year, latitude)
        return when {
            dyy < 91 -> a + (b - a) / 91.0 * dyy
            dyy < 137 -> b + (c - b) / 46.0 * (dyy - 91)
            dyy < 183 -> c + (d - c) / 46.0 * (dyy - 137)
            dyy < 229 -> d + (c - d) / 46.0 * (dyy - 183)
            dyy < 275 -> c + (b - c) / 46.0 * (dyy - 229)
            else -> b + (a - b) / 91.0 * (dyy - 275)
        }
    }

    fun seasonAdjustedMorningTwilight(latitude: Double, dayOfYear: Int, year: Int, sunriseMillis: Long): Long {
        val a = 75 + 28.65 / 55.0 * abs(latitude)
        val b = 75 + 19.44 / 55.0 * abs(latitude)
        val c = 75 + 32.74 / 55.0 * abs(latitude)
        val d = 75 + 48.1 / 55.0 * abs(latitude)
        val adjustment = seasonAdjustment(dayOfYear, year, latitude, a, b, c, d)
        return sunriseMillis + (PrayerMath.jsRound(adjustment * -60.0) * 1000).toLong()
    }

    fun seasonAdjustedEveningTwilight(latitude: Double, dayOfYear: Int, year: Int, sunsetMillis: Long): Long {
        // Shafaq.General coefficients (adhan default).
        val a = 75 + 25.6 / 55.0 * abs(latitude)
        val b = 75 + 2.05 / 55.0 * abs(latitude)
        val c = 75 - 9.21 / 55.0 * abs(latitude)
        val d = 75 + 6.14 / 55.0 * abs(latitude)
        val adjustment = seasonAdjustment(dayOfYear, year, latitude, a, b, c, d)
        return sunsetMillis + (PrayerMath.jsRound(adjustment * 60.0) * 1000).toLong()
    }
}

private class SolarCoordinates(julianDay: Double) {
    val declination: Double
    val rightAscension: Double
    val apparentSiderealTime: Double

    init {
        val t = Astronomical.julianCentury(julianDay)
        val l0 = Astronomical.meanSolarLongitude(t)
        val lp = Astronomical.meanLunarLongitude(t)
        val omega = Astronomical.ascendingLunarNodeLongitude(t)
        val lambda = PrayerMath.d2r(Astronomical.apparentSolarLongitude(t, l0))
        val theta0 = Astronomical.meanSiderealTime(t)
        val dPsi = Astronomical.nutationInLongitude(l0, lp, omega)
        val dEpsilon = Astronomical.nutationInObliquity(l0, lp, omega)
        val epsilon0 = Astronomical.meanObliquityOfTheEcliptic(t)
        val epsilonApparent = PrayerMath.d2r(Astronomical.apparentObliquityOfTheEcliptic(t, epsilon0))
        declination = PrayerMath.r2d(asin(sin(epsilonApparent) * sin(lambda)))
        rightAscension = PrayerMath.unwindAngle(
            PrayerMath.r2d(atan2(cos(epsilonApparent) * sin(lambda), cos(lambda)))
        )
        apparentSiderealTime = theta0 + dPsi * 3600.0 * cos(PrayerMath.d2r(epsilon0 + dEpsilon)) / 3600.0
    }
}

private class SolarTime(date: Calendar, private val latitude: Double, private val longitude: Double) {
    val transit: Double
    val sunrise: Double
    val sunset: Double
    val approxTransit: Double
    private val solar: SolarCoordinates
    private val prevSolar: SolarCoordinates
    private val nextSolar: SolarCoordinates

    init {
        val julianDay = Astronomical.julianDay(
            date.get(Calendar.YEAR), date.get(Calendar.MONTH) + 1, date.get(Calendar.DAY_OF_MONTH), 0.0
        )
        solar = SolarCoordinates(julianDay)
        prevSolar = SolarCoordinates(julianDay - 1)
        nextSolar = SolarCoordinates(julianDay + 1)
        approxTransit = Astronomical.approximateTransit(longitude, solar.apparentSiderealTime, solar.rightAscension)
        val solarAltitude = -50.0 / 60.0
        transit = Astronomical.correctedTransit(
            approxTransit, longitude, solar.apparentSiderealTime,
            solar.rightAscension, prevSolar.rightAscension, nextSolar.rightAscension,
        )
        sunrise = Astronomical.correctedHourAngle(
            approxTransit, solarAltitude, latitude, longitude, false,
            solar.apparentSiderealTime, solar.rightAscension, prevSolar.rightAscension, nextSolar.rightAscension,
            solar.declination, prevSolar.declination, nextSolar.declination,
        )
        sunset = Astronomical.correctedHourAngle(
            approxTransit, solarAltitude, latitude, longitude, true,
            solar.apparentSiderealTime, solar.rightAscension, prevSolar.rightAscension, nextSolar.rightAscension,
            solar.declination, prevSolar.declination, nextSolar.declination,
        )
    }

    fun hourAngle(angle: Double, afterTransit: Boolean): Double =
        Astronomical.correctedHourAngle(
            approxTransit, angle, latitude, longitude, afterTransit,
            solar.apparentSiderealTime, solar.rightAscension, prevSolar.rightAscension, nextSolar.rightAscension,
            solar.declination, prevSolar.declination, nextSolar.declination,
        )

    fun afternoon(shadowLength: Double): Double {
        val tangent = abs(latitude - solar.declination)
        val inverse = shadowLength + tan(PrayerMath.d2r(tangent))
        val angle = PrayerMath.r2d(atan(1.0 / inverse))
        return hourAngle(angle, true)
    }
}

/** Calculation parameters for one method (adhan CalculationParameters). */
class CalculationParameters(
    val method: String,
    val fajrAngle: Double,
    val ishaAngle: Double,
    val ishaInterval: Double = 0.0,
    val maghribAngle: Double = 0.0,
) {
    var hanafiMadhab: Boolean = false
    var seventhOfTheNight: Boolean = false
    var roundingUp: Boolean = false
    val methodAdjustments: MutableMap<String, Int> = mutableMapOf(
        "fajr" to 0, "sunrise" to 0, "dhuhr" to 0, "asr" to 0, "maghrib" to 0, "isha" to 0,
    )
}

object CalculationMethods {
    val ids = listOf(
        "MuslimWorldLeague", "Karachi", "UmmAlQura", "Egyptian", "NorthAmerica",
        "MoonsightingCommittee", "Dubai", "Qatar", "Kuwait", "Singapore", "Turkey", "Tehran", "Other",
    )
    val labels: Map<String, String> = mapOf(
        "MuslimWorldLeague" to "Muslim World League",
        "Karachi" to "University of Islamic Sciences, Karachi",
        "UmmAlQura" to "Umm al-Qura University, Makkah",
        "Egyptian" to "Egyptian General Authority of Survey",
        "NorthAmerica" to "Islamic Society of North America",
        "MoonsightingCommittee" to "Moonsighting Committee Worldwide",
        "Dubai" to "Dubai (UAE)",
        "Qatar" to "Qatar",
        "Kuwait" to "Kuwait",
        "Singapore" to "Singapore, Malaysia and Indonesia",
        "Turkey" to "Diyanet İşleri (Turkey)",
        "Tehran" to "Institute of Geophysics, University of Tehran",
        "Other" to "Other",
    )

    fun parametersFor(id: String): CalculationParameters = when (id) {
        "Egyptian" -> CalculationParameters("Egyptian", 19.5, 17.5).apply { methodAdjustments["dhuhr"] = 1 }
        "Karachi" -> CalculationParameters("Karachi", 18.0, 18.0).apply { methodAdjustments["dhuhr"] = 1 }
        "UmmAlQura" -> CalculationParameters("UmmAlQura", 18.5, 0.0, 90.0)
        "Dubai" -> CalculationParameters("Dubai", 18.2, 18.2).apply {
            methodAdjustments["sunrise"] = -3; methodAdjustments["dhuhr"] = 3
            methodAdjustments["asr"] = 3; methodAdjustments["maghrib"] = 3
        }
        "MoonsightingCommittee" -> CalculationParameters("MoonsightingCommittee", 18.0, 18.0).apply {
            methodAdjustments["dhuhr"] = 5; methodAdjustments["maghrib"] = 3
        }
        "NorthAmerica" -> CalculationParameters("NorthAmerica", 15.0, 15.0).apply { methodAdjustments["dhuhr"] = 1 }
        "Kuwait" -> CalculationParameters("Kuwait", 18.0, 17.5)
        "Qatar" -> CalculationParameters("Qatar", 18.0, 0.0, 90.0)
        "Singapore" -> CalculationParameters("Singapore", 20.0, 18.0).apply {
            methodAdjustments["dhuhr"] = 1; roundingUp = true
        }
        "Tehran" -> CalculationParameters("Tehran", 17.7, 14.0, 0.0, 4.5)
        "Turkey" -> CalculationParameters("Turkey", 18.0, 17.0).apply {
            methodAdjustments["sunrise"] = -7; methodAdjustments["dhuhr"] = 5
            methodAdjustments["asr"] = 4; methodAdjustments["maghrib"] = 7
        }
        "Other" -> CalculationParameters("Other", 0.0, 0.0)
        else -> CalculationParameters("MuslimWorldLeague", 18.0, 17.0).apply { methodAdjustments["dhuhr"] = 1 }
    }
}

data class PrayerSchedule(
    val fajr: Long, val sunrise: Long, val dhuhr: Long,
    val asr: Long, val maghrib: Long, val isha: Long,
) {
    fun millisFor(name: String): Long = when (name) {
        "fajr" -> fajr; "sunrise" -> sunrise; "dhuhr" -> dhuhr
        "asr" -> asr; "maghrib" -> maghrib; else -> isha
    }
}

object PrayerTimes {
    val names = listOf("fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha")
    val alertable = listOf("fajr", "dhuhr", "asr", "maghrib", "isha")
    val labels: Map<String, String> = mapOf(
        "fajr" to "Fajr", "sunrise" to "Sunrise", "dhuhr" to "Dhuhr",
        "asr" to "Asr", "maghrib" to "Maghrib", "isha" to "Isha",
    )
    val arabicLabels: Map<String, String> = mapOf(
        "fajr" to "الفجر", "sunrise" to "الشروق", "dhuhr" to "الظهر",
        "asr" to "العصر", "maghrib" to "المغرب", "isha" to "العشاء",
    )

    fun compute(
        latitude: Double, longitude: Double, date: Calendar,
        params: CalculationParameters,
    ): PrayerSchedule {
        val year = date.get(Calendar.YEAR)
        val month = date.get(Calendar.MONTH)
        val day = date.get(Calendar.DAY_OF_MONTH)

        fun utcMillisFromHours(hoursFloat: Double, y: Int = year, m: Int = month, d: Int = day): Long {
            if (hoursFloat.isNaN()) return Long.MIN_VALUE
            val h = floor(hoursFloat).toInt()
            val minutes = floor((hoursFloat - h) * 60).toInt()
            val seconds = floor((hoursFloat - h - minutes / 60.0) * 3600).toInt()
            val cal = Calendar.getInstance(TimeZone.getTimeZone("UTC"))
            cal.set(y, m, d, h, minutes, seconds)
            cal.set(Calendar.MILLISECOND, 0)
            return cal.timeInMillis
        }

        var solarTime = SolarTime(date, latitude, longitude)
        var dhuhr = utcMillisFromHours(solarTime.transit)
        var sunrise = utcMillisFromHours(solarTime.sunrise)
        var sunset = utcMillisFromHours(solarTime.sunset)

        val tomorrow = date.clone() as Calendar
        tomorrow.add(Calendar.DAY_OF_MONTH, 1)
        var tomorrowSolar = SolarTime(tomorrow, latitude, longitude)

        val polarDayNight = sunrise == Long.MIN_VALUE || sunset == Long.MIN_VALUE ||
            tomorrowSolar.sunrise.isNaN()

        if (sunrise == Long.MIN_VALUE || sunset == Long.MIN_VALUE || tomorrowSolar.sunrise.isNaN()) {
            // Polar day/night fallback (adhan's Unresolved resolution): keep
            // times usable around solar noon instead of propagating NaN.
            val transit = solarTime.transit
            if (sunrise == Long.MIN_VALUE) sunrise = utcMillisFromHours(transit - 6.0)
            if (sunset == Long.MIN_VALUE) sunset = utcMillisFromHours(transit + 6.0)
        }

        val shadowLength = if (params.hanafiMadhab) 2.0 else 1.0
        val asr = utcMillisFromHours(solarTime.afternoon(shadowLength))
        val tomorrowSunrise = utcMillisFromHours(
            tomorrowSolar.sunrise,
            tomorrow.get(Calendar.YEAR), tomorrow.get(Calendar.MONTH), tomorrow.get(Calendar.DAY_OF_MONTH),
        )
        val nightSeconds = if (tomorrowSunrise == Long.MIN_VALUE || sunset == Long.MIN_VALUE) {
            0.0
        } else {
            (tomorrowSunrise - sunset) / 1000.0
        }
        // Desktop worship.ts mirrors adhan's recommendation: above 48°
        // latitude the seventh-of-the-night portion replaces the default
        // middle-of-the-night fallback.
        val portion = if (params.seventhOfTheNight || abs(latitude) > 48.0) 1.0 / 7.0 else 1.0 / 2.0
        val dayOfYear = Astronomical.dayOfYear(year, month, day)
        val highLatitudeThreshold = 55.0

        var fajr = if (polarDayNight) Long.MIN_VALUE else utcMillisFromHours(solarTime.hourAngle(-params.fajrAngle, false))
        if (params.method == "MoonsightingCommittee" && latitude >= highLatitudeThreshold) {
            fajr = sunrise - (nightSeconds / 7.0 * 1000).toLong()
        }
        val safeFajr = when {
            sunrise == Long.MIN_VALUE -> Long.MIN_VALUE
            params.method == "MoonsightingCommittee" ->
                Astronomical.seasonAdjustedMorningTwilight(latitude, dayOfYear, year, sunrise)
            else -> sunrise - (portion * nightSeconds * 1000).toLong()
        }
        if (safeFajr != Long.MIN_VALUE && (fajr == Long.MIN_VALUE || safeFajr > fajr)) fajr = safeFajr

        var isha: Long
        if (params.ishaInterval > 0) {
            isha = sunset + (params.ishaInterval * 60 * 1000).toLong()
        } else {
            isha = utcMillisFromHours(solarTime.hourAngle(-params.ishaAngle, true))
            if (params.method == "MoonsightingCommittee" && latitude >= highLatitudeThreshold) {
                isha = sunset + (nightSeconds / 7.0 * 1000).toLong()
            }
            val safeIsha = when {
                sunset == Long.MIN_VALUE -> Long.MIN_VALUE
                params.method == "MoonsightingCommittee" ->
                    Astronomical.seasonAdjustedEveningTwilight(latitude, dayOfYear, year, sunset)
                else -> sunset + (portion * nightSeconds * 1000).toLong()
            }
            if (safeIsha != Long.MIN_VALUE && (isha == Long.MIN_VALUE || safeIsha < isha)) isha = safeIsha
        }

        var maghrib = sunset
        if (params.maghribAngle > 0) {
            val angleBased = utcMillisFromHours(solarTime.hourAngle(-params.maghribAngle, true))
            if (angleBased != Long.MIN_VALUE && sunset < angleBased && isha > angleBased) {
                maghrib = angleBased
            }
        }

        fun adjusted(millis: Long, key: String): Long =
            if (millis == Long.MIN_VALUE) millis else millis + (params.methodAdjustments[key] ?: 0) * 60_000L

        fun rounded(millis: Long): Long {
            if (millis == Long.MIN_VALUE) return millis
            val seconds = ((millis / 1000) % 60).toInt()
            val offset = when {
                params.roundingUp -> 60 - seconds
                seconds >= 30 -> 60 - seconds
                else -> -seconds
            }
            return millis + offset * 1000L
        }

        return PrayerSchedule(
            fajr = rounded(adjusted(fajr, "fajr")),
            sunrise = rounded(adjusted(sunrise, "sunrise")),
            dhuhr = rounded(adjusted(dhuhr, "dhuhr")),
            asr = rounded(adjusted(asr, "asr")),
            maghrib = rounded(adjusted(maghrib, "maghrib")),
            isha = rounded(adjusted(isha, "isha")),
        )
    }

    /** Next alertable prayer strictly after [nowMillis], checking today and tomorrow. */
    fun nextPrayer(
        latitude: Double, longitude: Double, nowMillis: Long, params: CalculationParameters,
    ): Pair<String, Long>? {
        for (offset in 0..1) {
            val cal = Calendar.getInstance()
            cal.timeInMillis = nowMillis
            cal.add(Calendar.DAY_OF_MONTH, offset)
            val schedule = compute(latitude, longitude, cal, params)
            for (name in alertable) {
                val at = schedule.millisFor(name)
                if (at != Long.MIN_VALUE && at > nowMillis) return name to at
            }
        }
        return null
    }

    fun currentPrayer(schedule: PrayerSchedule, nowMillis: Long): String? {
        val order = listOf("isha", "maghrib", "asr", "dhuhr", "sunrise", "fajr")
        for (name in order) {
            val at = schedule.millisFor(name)
            if (at != Long.MIN_VALUE && nowMillis >= at) return name
        }
        return null
    }

    /** Qibla bearing in degrees clockwise from true north (adhan formula). */
    fun qiblaDirection(latitude: Double, longitude: Double): Double {
        val makkahLat = 21.4225241
        val makkahLng = 39.8261818
        val term1 = sin(PrayerMath.d2r(makkahLng) - PrayerMath.d2r(longitude))
        val term2 = cos(PrayerMath.d2r(latitude)) * tan(PrayerMath.d2r(makkahLat))
        val term3 = sin(PrayerMath.d2r(latitude)) * cos(PrayerMath.d2r(makkahLng) - PrayerMath.d2r(longitude))
        val angle = atan2(term1, term2 - term3)
        return PrayerMath.unwindAngle(PrayerMath.r2d(angle))
    }

    fun compassPoint(bearing: Double): String {
        val points = arrayOf(
            "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
            "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
        )
        val normalized = ((bearing % 360) + 360) % 360
        return points[(PrayerMath.jsRound(normalized / 22.5).toInt()) % 16]
    }

    fun distanceToKaabaKm(latitude: Double, longitude: Double): Double {
        val kaabaLat = 21.422487
        val kaabaLng = 39.826206
        fun rad(d: Double) = d * PI / 180.0
        val dLat = rad(kaabaLat - latitude)
        val dLng = rad(kaabaLng - longitude)
        val a = sin(dLat / 2).pow(2) + cos(rad(latitude)) * cos(rad(kaabaLat)) * sin(dLng / 2).pow(2)
        return 6371.0 * 2 * atan2(sqrt(a), sqrt(1 - a))
    }
}

/** Tabular (arithmetical) Hijri conversion — deterministic on every API level. */
object HijriCalendar {
    val monthNames = listOf(
        "Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Ula",
        "Jumada al-Akhirah", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhul-Hijjah",
    )
    val monthArabic = listOf(
        "محرّم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
        "رجب", "شعبان", "رمضان", "شوّال", "ذو القعدة", "ذو الحجّة",
    )

    private fun yearLength(year: Int): Int = if (((11 * year + 14) % 30) < 11) 355 else 354

    private fun monthLength(year: Int, month: Int): Int = when {
        month == 12 -> if (yearLength(year) == 355) 30 else 29
        month % 2 == 1 -> 30
        else -> 29
    }

    /** Returns (day, month 1-12, year) for the given epoch millis (local date). */
    fun fromMillis(millis: Long): Triple<Int, Int, Int> {
        val cal = Calendar.getInstance()
        cal.timeInMillis = millis
        val jd = Astronomical.julianDay(
            cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH), 0.0,
        )
        val jdn = floor(jd + 0.5).toInt()
        var days = jdn - 1948440
        var year = 1
        while (days >= yearLength(year)) {
            days -= yearLength(year)
            year++
        }
        var month = 1
        while (days >= monthLength(year, month)) {
            days -= monthLength(year, month)
            month++
        }
        return Triple(days + 1, month, year)
    }

    fun format(millis: Long): String {
        val (day, month, year) = fromMillis(millis)
        val name = monthNames.getOrNull(month - 1) ?: ""
        return "$day $name $year AH"
    }

    /** Next local-midnight-ish instant (local noon) matching the Hijri month/day, scanning up to 400 days. */
    fun nextOccurrence(month: Int, day: Int, fromMillis: Long): Long? {
        val base = Calendar.getInstance()
        base.timeInMillis = fromMillis
        base.set(Calendar.HOUR_OF_DAY, 12); base.set(Calendar.MINUTE, 0); base.set(Calendar.SECOND, 0)
        base.set(Calendar.MILLISECOND, 0)
        for (offset in 0..400) {
            val cal = base.clone() as Calendar
            cal.add(Calendar.DAY_OF_MONTH, offset)
            val (_, m, d) = fromMillis(cal.timeInMillis)
            if (m == month && d == day) return cal.timeInMillis
        }
        return null
    }
}

data class PrayerPlace(
    val id: String, val label: String, val latitude: Double, val longitude: Double,
    val method: String, val hanafi: Boolean,
)

object PrayerPlaces {
    val list: List<PrayerPlace> = listOf(
        PrayerPlace("kanpur", "Kanpur, India", 26.4499, 80.3319, "Karachi", true),
        PrayerPlace("lucknow", "Lucknow, India", 26.8467, 80.9462, "Karachi", true),
        PrayerPlace("delhi", "New Delhi, India", 28.6139, 77.209, "Karachi", true),
        PrayerPlace("mumbai", "Mumbai, India", 19.076, 72.8777, "Karachi", true),
        PrayerPlace("hyderabad", "Hyderabad, India", 17.385, 78.4867, "Karachi", true),
        PrayerPlace("kolkata", "Kolkata, India", 22.5726, 88.3639, "Karachi", true),
        PrayerPlace("karachi", "Karachi, Pakistan", 24.8607, 67.0011, "Karachi", true),
        PrayerPlace("lahore", "Lahore, Pakistan", 31.5204, 74.3587, "Karachi", true),
        PrayerPlace("dhaka", "Dhaka, Bangladesh", 23.8103, 90.4125, "Karachi", true),
        PrayerPlace("makkah", "Makkah, Saudi Arabia", 21.3891, 39.8579, "UmmAlQura", true),
        PrayerPlace("madinah", "Madinah, Saudi Arabia", 24.5247, 39.5692, "UmmAlQura", true),
        PrayerPlace("dubai", "Dubai, UAE", 25.2048, 55.2708, "Dubai", true),
        PrayerPlace("istanbul", "Istanbul, Türkiye", 41.0082, 28.9784, "Turkey", true),
        PrayerPlace("cairo", "Cairo, Egypt", 30.0444, 31.2357, "Egyptian", true),
        PrayerPlace("kuala-lumpur", "Kuala Lumpur, Malaysia", 3.139, 101.6869, "Singapore", true),
        PrayerPlace("jakarta", "Jakarta, Indonesia", -6.2088, 106.8456, "Singapore", true),
        PrayerPlace("london", "London, United Kingdom", 51.5074, -0.1278, "MoonsightingCommittee", true),
        PrayerPlace("new-york", "New York, United States", 40.7128, -74.006, "NorthAmerica", true),
        PrayerPlace("toronto", "Toronto, Canada", 43.6532, -79.3832, "NorthAmerica", true),
    )

    fun byId(id: String): PrayerPlace = list.firstOrNull { it.id == id } ?: list.first()
}

data class IslamicEvent(val id: String, val title: String, val detail: String, val month: Int, val day: Int)

fun localNoonMillis(millis: Long): Long {
    val cal = Calendar.getInstance()
    cal.timeInMillis = millis
    cal.set(Calendar.HOUR_OF_DAY, 12)
    cal.set(Calendar.MINUTE, 0)
    cal.set(Calendar.SECOND, 0)
    cal.set(Calendar.MILLISECOND, 0)
    return cal.timeInMillis
}

object IslamicEvents {
    val list: List<IslamicEvent> = listOf(
        IslamicEvent("new-year", "Islamic New Year", "1 Muharram — the Hijri year begins.", 1, 1),
        IslamicEvent("ashura", "Day of Ashura", "10 Muharram — a recommended day of fasting.", 1, 10),
        IslamicEvent("mawlid", "Mawlid an-Nabi ﷺ", "12 Rabi' al-Awwal — the blessed birth of the Prophet Muhammad ﷺ, remembered with salawat and nasheeds.", 3, 12),
        IslamicEvent("isra-miraj", "Al-Isra' wal-Mi'raj", "27 Rajab — the Night Journey and Ascension, as commonly commemorated.", 7, 27),
        IslamicEvent("mid-shaban", "Laylat al-Bara'ah (Shab-e-Barat)", "15 Sha'ban — the night of the middle of Sha'ban, spent in worship and seeking forgiveness.", 8, 15),
        IslamicEvent("ramadan", "Ramadan begins", "1 Ramadan — the month of fasting starts.", 9, 1),
        IslamicEvent("last-ten", "The last ten nights", "From the night before 21 Ramadan — seek Laylat al-Qadr.", 9, 21),
        IslamicEvent("eid-al-fitr", "Eid al-Fitr", "1 Shawwal — the celebration that ends Ramadan.", 10, 1),
        IslamicEvent("arafah", "Day of Arafah", "9 Dhu al-Hijjah — the heart of Hajj, a day of fasting for those not on pilgrimage. The Takbir of Tashriq begins after Fajr.", 12, 9),
        IslamicEvent("eid-al-adha", "Eid al-Adha", "10 Dhu al-Hijjah — the festival of sacrifice.", 12, 10),
    )

    fun upcoming(fromMillis: Long): List<Pair<IslamicEvent, Long>> =
        list.mapNotNull { event ->
            HijriCalendar.nextOccurrence(event.month, event.day, fromMillis)?.let { event to it }
        }.sortedBy { it.second }
}

/**
 * Prayer-alert alarms. Shared by [MainActivity] (recompute on open/change),
 * the worship toggle, and [ReminderReceiver] (re-arm the rolling window after
 * a PRAYER alarm fires, so alerts keep working even if the app is rarely
 * opened).
 *
 * Schedules the five alertable prayers (Fajr/Dhuhr/Asr/Maghrib/Isha) for the
 * next [HORIZON_DAYS] days using inexact alarms (setAndAllowWhileIdle), and
 * cancels stale slots first so toggling off or changing place/method/madhab
 * never leaves ghost alarms behind.
 */
object PrayerAlertScheduler {
    private const val PREF = "islamiclib_prefs"
    private const val ALERT_BASE = 9500
    private const val HORIZON_DAYS = 7

    private fun requestCode(offset: Int, index: Int) = ALERT_BASE + offset * 10 + index

    private fun intentFor(context: Context): android.content.Intent =
        android.content.Intent(context, ReminderReceiver::class.java)

    fun enabled(context: Context): Boolean =
        context.getSharedPreferences(PREF, Context.MODE_PRIVATE).getBoolean("prayer_alerts", true)

    fun schedule(context: Context) {
        runCatching { scheduleInner(context) }
            .onFailure { android.util.Log.e("IslamicLib", "prayer alert scheduling failed", it) }
    }

    private fun scheduleInner(context: Context) {
        if (!enabled(context)) {
            cancel(context)
            return
        }
        val prefs = context.getSharedPreferences(PREF, Context.MODE_PRIVATE)
        val place = PrayerPlaces.byId(prefs.getString("prayer_place", "kanpur") ?: "kanpur")
        val methodId = prefs.getString("prayer_method", null) ?: place.method
        val madhab = prefs.getString("prayer_madhab", "hanafi") ?: "hanafi"
        val params = CalculationMethods.parametersFor(methodId).apply {
            hanafiMadhab = madhab == "hanafi"
        }
        val timeFormat = java.text.SimpleDateFormat("h:mm a", java.util.Locale.getDefault())
        val alarm = context.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager

        // Cancel the whole request-code space first; stale alarms for shifted
        // prayer times must not survive a reschedule.
        cancel(context)

        for (offset in 0 until HORIZON_DAYS) {
            val cal = Calendar.getInstance()
            cal.add(Calendar.DAY_OF_MONTH, offset)
            val schedule = PrayerTimes.compute(place.latitude, place.longitude, cal, params)
            PrayerTimes.alertable.forEachIndexed { index, name ->
                val at = schedule.millisFor(name)
                if (at == Long.MIN_VALUE || at <= System.currentTimeMillis()) return@forEachIndexed
                val intent = intentFor(context).apply {
                    putExtra(ReminderReceiver.EXTRA_ID, "prayer_$name")
                    putExtra(ReminderReceiver.EXTRA_TITLE, "${PrayerTimes.labels[name]} — time for prayer")
                    putExtra(ReminderReceiver.EXTRA_KIND, "PRAYER")
                    putExtra(
                        ReminderReceiver.EXTRA_NOTE,
                        "${PrayerTimes.labels[name]} at ${timeFormat.format(java.util.Date(at))} · ${HijriCalendar.format(at)}",
                    )
                }
                val pi = android.app.PendingIntent.getBroadcast(
                    context,
                    requestCode(offset, index),
                    intent,
                    android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE,
                )
                alarm.setAndAllowWhileIdle(android.app.AlarmManager.RTC_WAKEUP, at, pi)
            }
        }
    }

    fun cancel(context: Context) {
        val alarm = context.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager
        for (offset in 0 until HORIZON_DAYS) {
            for (index in PrayerTimes.alertable.indices) {
                val pi = android.app.PendingIntent.getBroadcast(
                    context,
                    requestCode(offset, index),
                    intentFor(context),
                    android.app.PendingIntent.FLAG_NO_CREATE or android.app.PendingIntent.FLAG_IMMUTABLE,
                ) ?: continue
                alarm.cancel(pi)
            }
        }
    }
}
