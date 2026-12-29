/** Una regla de negocio impide la operación. El mensaje se puede mostrar al usuario. */
export class DomainError extends Error {
  override readonly name = 'DomainError';
}
