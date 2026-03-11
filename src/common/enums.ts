export enum SeatStatus {
  AVAILABLE = 'AVAILABLE',
  HELD = 'HELD',
  CONFIRMED = 'CONFIRMED',
}

export enum CheckInStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  WAITING_FOR_PAYMENT = 'WAITING_FOR_PAYMENT',
  COMPLETED = 'COMPLETED',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}
