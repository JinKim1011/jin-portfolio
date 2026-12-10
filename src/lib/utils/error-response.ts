export type ErrorResponseConfig = {
  message: string;
  status: number;
};

export function errorResponse({
  message,
  status,
}: ErrorResponseConfig): Response {
  return Response.json({ message }, { status });
}
