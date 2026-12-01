-- PostHog insight dt0bIxs7, on private dashboard 2440277 in project 781540.
-- Run inside PostHog; {filters} applies the insight/dashboard date filters.
-- No visitor data or read credentials are stored in this repository.
SELECT
    formatDateTime(toTimeZone(timestamp, 'America/Cambridge_Bay'), '%m-%d %H:%i:%s') AS `访问时间（山地）`,
    coalesce(nullIf(toString(properties.$ip), ''), '未采集') AS `IP 地址`,
    properties.$pathname AS `访问路径`,
    coalesce(nullIf(toString(properties.$geoip_country_name), ''), '未采集') AS `国家地区`,
    properties.$browser AS `浏览器`,
    if(startsWith(distinct_id, 'cookieless_'), '基础统计', if(properties.site_analytics_mode = 'automatic', '地区自动录制', '允许回放')) AS `记录方式`,
    if(NOT startsWith(distinct_id, 'cookieless_') AND notEmpty(toString(properties.$session_id)),
       concat('https://us.posthog.com/project/781540/replay/', toString(properties.$session_id)), '') AS `回放入口`
FROM events
WHERE event = '$pageview' AND properties.$host = 'xinhaodong.github.io' AND {filters}
ORDER BY timestamp DESC
LIMIT 100
