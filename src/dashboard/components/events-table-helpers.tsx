import { Tag } from "antd";

const beijingTimeFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
});

export function formatBeijingTime(timestamp: string) {
  return beijingTimeFormatter.format(new Date(timestamp)).replace(/\//g, "-");
}

export function eventTagColor(type: string) {
  switch (type) {
    case "connection":
      return "gold";
    case "state":
      return "processing";
    case "order":
      return "purple";
    case "instantActions":
      return "cyan";
    case "factsheet":
      return "geekblue";
    default:
      return "default";
  }
}

export function renderEventTypeTag(value: string) {
  return <Tag color={eventTagColor(value)}>{value}</Tag>;
}
