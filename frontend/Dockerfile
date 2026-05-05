FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .

EXPOSE 3000

# Vite dev server provides hot reload and runs on port 3000.
CMD ["npm", "run", "dev"]
