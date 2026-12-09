# 1. Берём официальный Node образ
FROM node:22-alpine

# 2. Рабочая папка внутри контейнера
WORKDIR /app

# 3. Копируем package.json
COPY package*.json ./

# 4. Устанавливаем зависимости
RUN npm install

# 5. Копируем весь код
COPY . .

# 6. Собираем проект
RUN npm run build

# 7. Открываем порт
EXPOSE 3001

# 8. Запускаем приложение
CMD ["node", "dist/main"]