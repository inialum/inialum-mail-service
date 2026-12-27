import type { Context } from 'hono'
import type { ZodError } from 'zod'

// Keep the public v1 response independent of Zod 4's issue names and metadata.
function validationIssues(error: ZodError, input: unknown) {
	return error.issues.map((issue) => {
		const { path, message } = issue
		if (issue.code === 'invalid_format' && issue.format === 'email') {
			return { code: 'invalid_string', validation: 'email', path, message }
		}
		if (issue.code === 'too_big' || issue.code === 'too_small') {
			const { origin, ...rest } = issue
			const detail =
				issue.code === 'too_small'
					? `at least ${issue.minimum}`
					: `at most ${issue.maximum}`
			return {
				...rest,
				type: origin,
				exact: issue.exact ?? false,
				message:
					origin === 'string'
						? `String must contain ${detail} character(s)`
						: message,
			}
		}
		if (issue.code !== 'invalid_type' && issue.code !== 'invalid_value')
			return issue
		const value = path.reduce<unknown>(
			(parent, key) =>
				parent && typeof parent === 'object' && Object.hasOwn(parent, key)
					? Reflect.get(parent, key)
					: undefined,
			input,
		)
		const received =
			value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value
		const expected =
			issue.code === 'invalid_type'
				? issue.expected
				: issue.values.map((v) => `'${String(v)}'`).join(' | ')
		if (issue.code === 'invalid_value' && typeof value === 'string') {
			return {
				code: 'invalid_enum_value',
				options: issue.values,
				received: value,
				path,
				message: `Invalid enum value. Expected ${expected}, received '${value}'`,
			}
		}
		const required = message === 'This field is required' ? message : 'Required'
		return {
			code: 'invalid_type',
			expected,
			received,
			path,
			message:
				received === 'undefined'
					? required
					: `Expected ${expected}, received ${received}`,
		}
	})
}

export function validationHook(
	result: { success: boolean; error?: ZodError; data?: unknown },
	c: Context,
) {
	if (!result.success && result.error) {
		return c.json(
			{
				message: 'Validation error',
				issues: validationIssues(result.error, result.data),
			},
			400,
		)
	}
}
