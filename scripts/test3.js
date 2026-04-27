f = 0 

function check() {
    return f !== 0;
}

function print(text) {
    console.log(text);
}

if (!check()) {
    print("yo");
}

