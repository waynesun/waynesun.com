(function () {
  var timePairEl = document.getElementById("time-pair");
  var nycTimeZone = "America/New_York";
  var showColon = true;

  if (!timePairEl || !window.Intl) {
    return;
  }

  var zoneLabelMap = {
    "America/New_York": "NYC",
    "America/Los_Angeles": "SF",
    "America/Chicago": "CHI",
    "America/Denver": "DEN",
    "America/Phoenix": "PHX",
    "America/Detroit": "DET",
    "America/Indiana/Indianapolis": "IND",
    "America/Boise": "BOI",
    "America/Adak": "ADK",
    "America/Juneau": "JNU",
    "America/Nome": "NOM",
    "America/Anchorage": "ANC",
    "Pacific/Honolulu": "HNL",
    "Europe/London": "LDN",
    "Europe/Paris": "PAR",
    "Europe/Berlin": "BER",
    "Europe/Madrid": "MAD",
    "Europe/Rome": "ROM",
    "Asia/Tokyo": "TYO",
    "Asia/Seoul": "SEL",
    "Asia/Singapore": "SG",
    "Asia/Hong_Kong": "HKG",
    "Asia/Dubai": "DXB",
    "Australia/Sydney": "SYD",
    "Australia/Melbourne": "MEL",
  };

  var partsFormatter = function (timeZone) {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: timeZone,
    });
  };

  var formatTime = function (date, timeZone, shouldShowColon) {
    var parts = partsFormatter(timeZone).formatToParts(date);
    var hour = "12";
    var minute = "00";
    var dayPeriod = "AM";

    parts.forEach(function (part) {
      if (part.type === "hour") {
        hour = part.value;
      } else if (part.type === "minute") {
        minute = part.value;
      } else if (part.type === "dayPeriod") {
        dayPeriod = part.value.toUpperCase();
      }
    });

    return hour + (shouldShowColon ? ":" : " ") + minute + " " + dayPeriod;
  };

  var toCityLabel = function (timeZone) {
    if (zoneLabelMap[timeZone]) {
      return zoneLabelMap[timeZone];
    }

    var parts = String(timeZone || "").split("/");
    var city = parts[parts.length - 1] || "Local";
    var words = city.replace(/_/g, " ").trim().split(/\s+/);

    if (words.length > 1) {
      var initials = words
        .map(function (word) {
          return word.charAt(0);
        })
        .join("")
        .toUpperCase();
      if (initials.length >= 2 && initials.length <= 3) {
        return initials;
      }
    }

    return city.replace(/_/g, "").slice(0, 3).toUpperCase() || "LOC";
  };

  var getLocalTimeZone = function () {
    var resolved = Intl.DateTimeFormat().resolvedOptions();
    return resolved.timeZone || "UTC";
  };

  var render = function () {
    var now = new Date();
    var localTimeZone = getLocalTimeZone();
    var localLabel = toCityLabel(localTimeZone);
    timePairEl.textContent = "NYC \u25ba " + localLabel + " " + formatTime(now, localTimeZone, showColon);
  };

  var tick = function () {
    showColon = !showColon;
    render();
  };

  window.addEventListener("resize", render);

  render();
  window.setInterval(tick, 1000);
})();
