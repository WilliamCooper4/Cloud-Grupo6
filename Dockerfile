FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev && npm update --omit=dev
COPY . .
EXPOSE 3000
CMD ["node", "init.js"]