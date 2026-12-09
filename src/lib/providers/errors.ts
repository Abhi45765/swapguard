export class ProviderUnavailable extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "ProviderUnavailable";
    this.statusCode = statusCode;
  }
}
