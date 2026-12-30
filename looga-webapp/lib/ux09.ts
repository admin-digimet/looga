export function numberedHeading(title: string) {
  return /^\s*(?:article\s+\d+\b|\d+(?:\.\d+)*(?:[.):]|\s+[-–—]|$))/i.test(
    title,
  );
}
export function paymentReference(params: Pick<URLSearchParams, 'get'>) {
  return params.get('reference')?.trim() || params.get('ref')?.trim() || '';
}
export function sessionReference() {
  try {
    return sessionStorage.getItem('looga_last_payment_ref')?.trim() || '';
  } catch {
    return '';
  }
}
