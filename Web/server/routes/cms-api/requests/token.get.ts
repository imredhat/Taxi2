import { issuePublicFormSession } from '../../../utils/public-form-session'
export default defineEventHandler(event => issuePublicFormSession(event, 'requests'))
