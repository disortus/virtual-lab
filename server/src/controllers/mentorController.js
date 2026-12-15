import { validateMentorPayload } from '../validators/mentorValidator.js';
import { askMentor } from '../services/aiMentorService.js';

function createMentorHandler(endpointType) {
  return async function handleMentorRequest(req, res, next) {
    try {
      const { error, errorCode, data } = validateMentorPayload(req.body, endpointType, req.locale);
      if (error) {
        return res.status(400).json({ error, errorCode });
      }

      const result = await askMentor(data);
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  };
}

export const explainExperiment = createMentorHandler('explain');
export const chatWithMentor = createMentorHandler('chat');
export const analyzeExperiment = createMentorHandler('analyze');
