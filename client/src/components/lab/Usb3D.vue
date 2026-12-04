<template>
  <!-- Flashdisk 3D (CSS): badan + konektor berupa balok. -->
  <div class="u3d" :class="{ spin, hid: dev.kind === 'hid' }" :style="{ '--body': dev.body, '--tag': dev.tag }">
    <div class="u3-rig">
      <div class="cub u3-body">
        <i v-for="f in FACES" :key="f" :class="'fc ' + f">
          <template v-if="f === 'f' || f === 'b'"><span class="u3-tag">{{ dev.label }}</span><span v-if="dev.kind === 'hid'" class="u3-led"></span></template>
        </i>
      </div>
      <div class="cub u3-con"><i v-for="f in FACES" :key="f" :class="'fc ' + f"></i></div>
    </div>
  </div>
</template>

<script setup>
defineProps({ dev: { type: Object, required: true }, spin: Boolean });
const FACES = ["f", "b", "l", "r", "t", "u"];
</script>
