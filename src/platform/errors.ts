/**
 * Error thrown by platform adapters.
 *
 * @public
 */
export class AdapterError extends Error {
  constructor(
    message: string,
    public readonly measurementId: string,
    public readonly operation?: string
  ) {
    super(message);
    this.name = 'AdapterError';
  }
}
