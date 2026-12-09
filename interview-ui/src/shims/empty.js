export default {};
export const GlobalWorkerOptions = {};
export const getDocument = (src) => {
  const data = src && src.data ? src.data : src;
  return {
    promise: Promise.resolve({
      numPages: 1,
      getPage: async () => ({
        getTextContent: async () => {
          let text = '';
          if (data) {
            try {
              const raw = new TextDecoder('latin1').decode(data);
              const matches = raw.match(/\(([^()]{3,})\)/g) || [];
              text = matches.map((m) => m.slice(1, -1)).join(' ').replace(/[^\x20-\x7E]+/g, ' ').trim();
            } catch {}
          }
          return { items: [{ str: (text && text.length >= 40) ? text : 'Uploaded PDF Resume - Candidate Technical Skills, Projects, and Experience' }] };
        }
      })
    })
  };
};
export const FaceLandmarker = { createFromOptions: async () => null };
export const ObjectDetector = { createFromOptions: async () => null };
export const FilesetResolver = { forVisionTasks: async () => null };
