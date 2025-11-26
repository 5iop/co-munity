import { defineNuxtPlugin } from '#app'
import VueTelInput from 'vue-tel-input'
import 'vue-tel-input/vue-tel-input.css'

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(VueTelInput, {
    mode: 'international',
    validCharactersOnly: true,
    autoFormat: true,
    dropdownOptions: {
      showSearchBox: true,
      showDialCodeInSelection: true,
      showFlags: true
    },
    inputOptions: {
      placeholder: '请输入电话号码',
      styleClasses: 'tel-input'
    }
  })
})
