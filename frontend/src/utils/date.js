export const parseUTC = (utcString) => {
  if (!utcString) return null;
  let cleanString = String(utcString).trim();
  if (!cleanString.endsWith('Z') && !cleanString.includes('+') && !/-\d{2}:\d{2}$/.test(cleanString)) {
    cleanString = cleanString.replace(' ', 'T') + 'Z';
  }
  return new Date(cleanString);
};

export const formatLocalDateTime = (utcString) => {
  const date = parseUTC(utcString);
  if (!date || isNaN(date.getTime())) return utcString || '';
  return date.toLocaleString(navigator.language, {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
};

export const formatLocalTime = (utcString) => {
  const date = parseUTC(utcString);
  if (!date || isNaN(date.getTime())) return utcString || '';
  return date.toLocaleTimeString(navigator.language, {
    hour: '2-digit',
    minute: '2-digit'
  });
};
