import type { ZodError } from 'zod'

// Preserve the v1 error response when Zod 4 changes issue names and metadata.
export function validationIssues(error: ZodError, input: unknown) {
	return error.issues.map((issue) => {
		const { path, message } = issue
		if (issue.code === 'invalid_format' && issue.format === 'email') {
			return { code: 'invalid_string', validation: 'email', path, message }
		}
		if (issue.code === 'too_big' || issue.code === 'too_small') {
			const { origin, ...rest } = issue
			return { ...rest, type: origin, exact: issue.exact ?? false }
		}
		if (issue.code === 'invalid_type') {
			const value = path.reduce<unknown>(
				(parent, key) =>
					parent && typeof parent === 'object' && Object.hasOwn(parent, key)
						? Reflect.get(parent, key)
						: undefined,
				input,
			)
			const received =
				value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value
			const detail =
				received === 'undefined'
					? message === 'This field is required'
						? message
						: 'Required'
					: `Expected ${issue.expected}, received ${received}`
			return { ...issue, message: detail, received }
		}
		return issue
	})
}
